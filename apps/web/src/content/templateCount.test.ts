import { expect, it } from 'vitest';
import { FLOW_TEMPLATES } from '../components/flow/templates';
import { APP_TEMPLATES } from '../components/miniapp/appBlocks';
import { TEMPLATE_COUNT } from './templateCount';

it('the landing page counts every bot and Mini App template', () => {
  expect(TEMPLATE_COUNT).toBe(FLOW_TEMPLATES.length + APP_TEMPLATES.length);
});
