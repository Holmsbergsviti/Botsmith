import type { FlowNode, MiniApp } from '@hob/flow';
import { appsApi, flowsApi } from './api';
import { layout } from '../components/flow/blocks';
import { localizeNodes } from '../components/flow/localize';
import { localizeApp } from '../components/miniapp/localize';
import type { Bundle } from '../content/bundles';
import type { TFn } from '../i18n';

// These save a starter as the bot's drafts, with its texts in the reader's language. With `publish`
// it is published too: for a brand-new draft bot that is safe (nothing reaches Telegram until a key
// is connected) and it means the chat's test and the Mini App page work straight away. For a bot that
// already runs, leave `publish` off so nothing changes for people until the owner publishes.

export async function applyFlow(botId: string, nodes: FlowNode[], t: TFn, publish = false): Promise<void> {
  await flowsApi.save(botId, { version: 1, nodes: layout(localizeNodes(nodes, t)) });
  if (publish) await flowsApi.publish(botId);
}

export async function applyApp(botId: string, app: MiniApp, t: TFn, publish = false): Promise<void> {
  await appsApi.save(botId, localizeApp(app, t));
  if (publish) await appsApi.publish(botId);
}

export async function applyBundle(botId: string, bundle: Bundle, t: TFn, publish = false): Promise<void> {
  await applyFlow(botId, bundle.flow, t, publish);
  await applyApp(botId, bundle.app, t, publish);
}
