import { appsApi, flowsApi } from './api';
import { layout } from '../components/flow/blocks';
import { localizeNodes } from '../components/flow/localize';
import { localizeApp } from '../components/miniapp/localize';
import type { Bundle } from '../content/bundles';
import type { TFn } from '../i18n';

/** Saves a bundle's chat and Mini App as the bot's drafts, with their texts in the reader's language. Nothing goes live until the bot is published. */
export async function applyBundle(botId: string, bundle: Bundle, t: TFn): Promise<void> {
  await flowsApi.save(botId, { version: 1, nodes: layout(localizeNodes(bundle.flow, t)) });
  await appsApi.save(botId, localizeApp(bundle.app, t));
}
