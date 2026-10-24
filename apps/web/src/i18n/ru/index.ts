// Russian translations, keyed by the English text exactly as it appears in t('...').
// One file per area of the site so translations stay easy to find.
import common from './common';
import landing from './landing';
import auth from './auth';
import dashboard from './dashboard';
import bot from './bot';
import flow from './flow';
import miniapp from './miniapp';
import tools from './tools';
import account from './account';
import legal from './legal';
import errors from './errors';
import templates from './templates';
import changelog from './changelog';
import onboarding from './onboarding';
import { INDUSTRY_RU } from '../../content/industries';
import { LARP_RU } from '../../content/larp';

export const RU: Record<string, string> = {
  // Templates for fifty kinds of business: written once, in both languages, in content/industries.ts
  ...INDUSTRY_RU,
  ...LARP_RU,
  ...errors,
  ...common,
  ...landing,
  ...auth,
  ...dashboard,
  ...bot,
  ...flow,
  ...miniapp,
  ...tools,
  ...account,
  ...legal,
  ...templates,
  ...changelog,
  ...onboarding,
};
