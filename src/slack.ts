import { App } from "@slack/bolt";
import { createHandler, VercelReceiver } from "@vercel/slack-bolt";
import { waitUntil } from "durable-harness";
import { agent } from "./agent";

const receiver = new VercelReceiver();

if (!process.env.SLACK_BOT_TOKEN || !process.env.SLACK_APP_TOKEN) {
	throw new Error("Set SLACK_BOT_TOKEN and SLACK_APP_TOKEN in .env");
}
const app = new App({
	token: process.env.SLACK_BOT_TOKEN,
	appToken: process.env.SLACK_APP_TOKEN,
	receiver,
	deferInitialization: true, // Required for serverless/Vercel environments
});

const threads = new Map<string, string>();

app.event("app_mention", async ({ event, client, logger }) => {
	let sessionId: string;
	const threadTs = event.thread_ts ?? event.ts;
	const threadKey = `${event.channel}:${threadTs}`;

	if (threads.has(threadKey)) {
		sessionId = threads.get(threadKey) || "";
	} else {
		sessionId = await agent.newSessionId();
		threads.set(threadKey, sessionId);
	}
	if (!threadTs) {
		await client.reactions.add({
			channel: event.channel,
			timestamp: event.ts,
			name: "eyes",
		});
	}

	const turn = agent
		.session(sessionId, {
			context: { channelId: event.channel, threadTs },
		})
		.prompt(event.text);

	client.agents.sessions.setStatus({
		channel_id: event.channel,
		thread_ts: threadTs,
		status: "processing",
	});
	await client.reactions.add({
		channel: event.channel,
		name: "eyes",
		timestamp: threadTs,
	});
	const turnComplete = async () => {
		try {
			while (!turn.readable) {
				await new Promise((resolve) => setTimeout(resolve, 250));
			}

			const stream = client.chatStream({
				channel: event.channel,
				recipient_team_id: event.team,
				recipient_user_id: event.user,
				thread_ts: event.thread_ts ?? event.ts,
			});
			let reasoningBlockNum = 0;
			let reasoningStartedAt: number | undefined;
			const finishReasoning = async () => {
				if (reasoningStartedAt === undefined) return;
				const seconds = Math.max(
					1,
					Math.round((Date.now() - reasoningStartedAt) / 1000),
				);
				await stream.append({
					chunks: [
						{
							type: "task_update",
							id: `reasoning_${reasoningBlockNum}`,
							title: `Thought for ${seconds} ${seconds === 1 ? "second" : "seconds"}`,
							status: "complete",
						},
					],
				});
				reasoningStartedAt = undefined;
			};

			try {
				for await (const item of turn) {
					if (item.type === "reasoning_delta" && item.delta) {
						if (reasoningStartedAt === undefined) {
							reasoningBlockNum++;
							reasoningStartedAt = Date.now();
							await stream.append({
								chunks: [
									{
										type: "task_update",
										id: `reasoning_${reasoningBlockNum}`,
										title: "Thinking…",
										status: "in_progress",
									},
								],
							});
						}
					} else if (item.type === "text_delta" && item.delta) {
						await finishReasoning();
						await stream.append({ markdown_text: item.delta });
					} else if (item.type === "tool_start") {
						await finishReasoning();
						await stream.append({
							chunks: [
								{
									type: "task_update",
									id: item.name + item.id,
									title: `Running ${item.name}`,
									status: "in_progress",
									details: formatPayload(item.inputPreview || ""),
								},
							],
						});
					} else if (item.type === "tool_end") {
						await stream.append({
							chunks: [
								{
									type: "task_update",
									id: item.name + item.id,
									title: `Ran ${item.name}`,
									status: "complete",
									details: formatPayload(item.content || ""),
								},
							],
						});
					}
				}
				await finishReasoning();
			} catch (error) {
				logger.error("Error while streaming response to Slack:", error);

				await stream.append({
					markdown_text: "\n\n_Sorry, the response was interrupted._",
				});
			} finally {
				await stream.stop();
			}
		} finally {
			await client.agents.sessions.setStatus({
				channel_id: event.channel,
				thread_ts: threadTs,
				status: "active",
			});
			await client.reactions.remove({
				channel: event.channel,
				name: "eyes",
				timestamp: threadTs,
			});
			await client.reactions.add({
				channel: event.channel,
				name: "check",
				timestamp: threadTs,
			});
		}
	};

	waitUntil(turnComplete());
});
app.message(async ({ message, event, client, logger }) => {
	if (message.channel_type === "im" && !message.subtype) {
		let sessionId: string;
		const threadTs = message.thread_ts ?? event.ts;
		const threadKey = `${event.channel}:${threadTs}`;

		if (threads.has(threadKey)) {
			sessionId = threads.get(threadKey) || "";
		} else {
			sessionId = await agent.newSessionId();
			threads.set(threadKey, sessionId);
		}
		if (!threadTs) {
			await client.reactions.add({
				channel: event.channel,
				timestamp: event.ts,
				name: "eyes",
			});
		}
		if (!message.text) {
			return;
		}
		const turn = agent
			.session(sessionId, {
				context: { channelId: event.channel, threadTs },
			})
			.prompt(message.text);

		await client.agents.sessions.setStatus({
			channel_id: event.channel,
			thread_ts: threadTs,
			status: "processing",
		});

		const turnComplete = async () => {
			try {
				while (!turn.readable) {
					await new Promise((resolve) => setTimeout(resolve, 250));
				}

				const stream = client.chatStream({
					channel: event.channel,
					recipient_user_id: message.user,
					thread_ts: message.thread_ts ?? event.ts,
				});
				let reasoningBlockNum = 0;
				let reasoningStartedAt: number | undefined;
				const finishReasoning = async () => {
					if (reasoningStartedAt === undefined) return;
					const seconds = Math.max(
						1,
						Math.round((Date.now() - reasoningStartedAt) / 1000),
					);
					await stream.append({
						chunks: [
							{
								type: "task_update",
								id: `reasoning_${reasoningBlockNum}`,
								title: `Thought for ${seconds} ${seconds === 1 ? "second" : "seconds"}`,
								status: "complete",
							},
						],
					});
					reasoningStartedAt = undefined;
				};

				try {
					for await (const item of turn) {
						if (item.type === "reasoning_delta" && item.delta) {
							if (reasoningStartedAt === undefined) {
								reasoningBlockNum++;
								reasoningStartedAt = Date.now();
								await stream.append({
									chunks: [
										{
											type: "task_update",
											id: `reasoning_${reasoningBlockNum}`,
											title: "Thinking…",
											status: "in_progress",
										},
									],
								});
							}
						} else if (item.type === "text_delta" && item.delta) {
							await finishReasoning();
							await stream.append({ markdown_text: item.delta });
						} else if (item.type === "tool_start") {
							await finishReasoning();
							await stream.append({
								chunks: [
									{
										type: "task_update",
										id: item.name + item.id,
										title: `Running ${item.name}`,
										status: "in_progress",
										details: formatPayload(item.inputPreview || ""),
									},
								],
							});
						} else if (item.type === "tool_end") {
							await stream.append({
								chunks: [
									{
										type: "task_update",
										id: item.name + item.id,
										title: `Ran ${item.name}`,
										status: "complete",
										details: formatPayload(item.content || ""),
									},
								],
							});
						}
					}
					await finishReasoning();
				} catch (error) {
					logger.error("Error while streaming response to Slack:", error);

					await stream.append({
						markdown_text: "\n\n_Sorry, the response was interrupted._",
					});
				} finally {
					await stream.stop();
				}
			} finally {
				await client.agents.sessions.setStatus({
					channel_id: event.channel,
					thread_ts: threadTs,
					status: "active",
				});
			}
		};

		waitUntil(turnComplete());
	}
});
app.event("agent_session_stopped", async ({ event, client }) => {
	const { channel, thread_ts } = event;
	const threadKey = `${channel}:${thread_ts}`;
	let sessionId: string;

	if (threads.has(threadKey)) {
		sessionId = threads.get(threadKey) || "";
	} else {
		sessionId = await agent.newSessionId();
		threads.set(threadKey, sessionId);
	}

	await agent.session(sessionId).cancel();
	await client.agents.sessions.setStatus({
		channel_id: event.channel,
		thread_ts,
		status: "suspended",
	});
});

function formatPayload(raw: string | null, maxLength = 200) {
	if (raw == null) return undefined;
	const text = typeof raw === "string" ? raw : JSON.stringify(raw);
	return text.length > maxLength ? `${text.slice(0, maxLength)}…` : text;
}

export const slackHandler = createHandler(app, receiver);
