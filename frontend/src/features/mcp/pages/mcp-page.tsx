import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { AccountMenu } from '../../../components/account-menu';
import { ArrowLeftIcon, ArrowRightIcon, PlugIcon, SparklesIcon } from '../../../assets/icons';
import { useTranslation } from '../../../i18n';
import { PROJECT_ROUTES } from '../../projects';
import { CodeBlock } from '../components/code-block';

const BUILD_COMMAND = `cd /absolute/path/to/Kanbot/server
npm install
npm run build`;

const DESKTOP_CONFIG = `{
  "mcpServers": {
    "kanbot": {
      "command": "/usr/bin/node",
      "args": [
        "/absolute/path/to/Kanbot/server/dist/mcp/index.js"
      ],
      "env": {
        "KANBOT_MCP_USER_EMAIL": "you@example.com"
      }
    }
  }
}`;

const HTTP_ENV = `MCP_HTTP_HOST=127.0.0.1
MCP_HTTP_PORT=3001
KANBOT_MCP_API_KEY=replace-with-a-long-random-secret`;

const KEY_COMMAND = 'openssl rand -hex 32';

const HTTP_RUN = `cd /absolute/path/to/Kanbot/server
npm run mcp:http`;

const TUNNEL_COMMAND = 'ngrok http 3001';

interface StepProps {
  index: number;
  title: string;
  children?: ReactNode;
}

function Step({ index, title, children }: StepProps) {
  return (
    <li className="flex gap-3">
      <span
        aria-hidden="true"
        className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-primary/10 text-[10px] font-semibold text-primary"
      >
        {index}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-medium text-foreground">{title}</p>
        {children ? (
          <div className="mt-1.5 space-y-2 text-[13px] leading-relaxed text-muted-foreground">
            {children}
          </div>
        ) : null}
      </div>
    </li>
  );
}

interface SetupSectionProps {
  title: string;
  description: string;
  icon: ReactNode;
  children: ReactNode;
}

function SetupSection({ title, description, icon, children }: SetupSectionProps) {
  return (
    <section className="rounded-xl border border-border bg-card p-4 shadow-[0_1px_2px_rgba(9,30,66,0.06)] sm:p-5">
      <div className="flex items-start gap-3">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
          {icon}
        </span>
        <div className="min-w-0">
          <h2 className="font-display text-base font-semibold tracking-tight text-foreground">
            {title}
          </h2>
          <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">{description}</p>
        </div>
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Badge({ icon, label }: { icon: ReactNode; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
      {icon}
      {label}
    </span>
  );
}

/**
 * `/mcp` — a setup guide that walks through connecting the Kanbot MCP server to
 * Claude Desktop (stdio) and Claude Web (Streamable HTTP). The page is read-only
 * documentation; it never talks to the MCP server itself.
 */
export function McpPage() {
  const { t } = useTranslation();

  return (
    <div className="min-h-svh bg-background">
      <header className="border-b border-border bg-card/75 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link
            to={PROJECT_ROUTES.list}
            className="inline-flex items-center gap-2 rounded-md text-[13px] font-medium text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowLeftIcon width={15} height={15} className="rtl:rotate-180" />
            {t('mcp.backToProjects')}
          </Link>

          <div className="flex items-center gap-1 sm:gap-2">
            <AccountMenu />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <header className="max-w-2xl">
          <p className="text-[11px] font-semibold tracking-[0.14em] text-primary uppercase">
            {t('mcp.eyebrow')}
          </p>
          <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-foreground sm:text-[1.75rem]">
            {t('mcp.title')}
          </h1>
          <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
            {t('mcp.description')}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Badge icon={<SparklesIcon width={13} height={13} />} label={t('mcp.badgeTools')} />
            <Badge icon={<PlugIcon width={13} height={13} />} label={t('mcp.badgeTransports')} />
          </div>
        </header>

        <div className="mt-6 flex flex-col gap-4">
          <section className="rounded-xl border border-border bg-card p-4 shadow-[0_1px_2px_rgba(9,30,66,0.06)] sm:p-5">
            <h2 className="font-display text-base font-semibold tracking-tight text-foreground">
              {t('mcp.requirementsTitle')}
            </h2>
            <ul className="mt-3 space-y-2 text-[13px] leading-relaxed text-muted-foreground">
              <li className="flex gap-2">
                <span aria-hidden="true" className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" />
                {t('mcp.requirementNode')}
              </li>
              <li className="flex gap-2">
                <span aria-hidden="true" className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" />
                {t('mcp.requirementRepo')}
              </li>
              <li className="flex gap-2">
                <span aria-hidden="true" className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" />
                {t('mcp.requirementAccount')}
              </li>
            </ul>
          </section>

          <SetupSection
            title={t('mcp.buildTitle')}
            description={t('mcp.buildDescription')}
            icon={<PlugIcon width={16} height={16} />}
          >
            <ol className="flex flex-col gap-3">
              <Step index={1} title={t('mcp.buildStep1')} />
              <Step index={2} title={t('mcp.buildStep2')}>
                <CodeBlock code={BUILD_COMMAND} label={t('mcp.buildTitle')} />
              </Step>
            </ol>
          </SetupSection>

          <SetupSection
            title={t('mcp.desktopTitle')}
            description={t('mcp.desktopDescription')}
            icon={<SparklesIcon width={16} height={16} />}
          >
            <ol className="flex flex-col gap-3">
              <Step index={1} title={t('mcp.desktopStep1')}>
                <CodeBlock
                  code="~/.config/Claude/claude_desktop_config.json"
                  label={t('mcp.desktopStep1')}
                />
              </Step>
              <Step index={2} title={t('mcp.desktopStep2')}>
                <CodeBlock code={DESKTOP_CONFIG} label={t('mcp.desktopStep2')} />
                <p>{t('mcp.desktopNote')}</p>
              </Step>
              <Step index={3} title={t('mcp.desktopStep3')} />
              <Step index={4} title={t('mcp.desktopStep4')} />
              <Step index={5} title={t('mcp.desktopStep5')}>
                <p className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-[13px] text-foreground">
                  {t('mcp.desktopPrompt')}
                </p>
              </Step>
            </ol>
          </SetupSection>

          <SetupSection
            title={t('mcp.remoteTitle')}
            description={t('mcp.remoteDescription')}
            icon={<ArrowRightIcon width={16} height={16} />}
          >
            <ol className="flex flex-col gap-3">
              <Step index={1} title={t('mcp.remoteStep1')}>
                <CodeBlock code={HTTP_ENV} label={t('mcp.remoteStep1')} />
              </Step>
              <Step index={2} title={t('mcp.remoteStep2')}>
                <CodeBlock code={KEY_COMMAND} label={t('mcp.remoteStep2')} />
              </Step>
              <Step index={3} title={t('mcp.remoteStep3')}>
                <CodeBlock code={HTTP_RUN} label={t('mcp.remoteStep3')} />
              </Step>
              <Step index={4} title={t('mcp.remoteStep4')}>
                <CodeBlock code={TUNNEL_COMMAND} label={t('mcp.remoteStep4')} />
              </Step>
              <Step index={5} title={t('mcp.remoteStep5')}>
                <CodeBlock
                  code="https://YOUR-TUNNEL-DOMAIN/mcp"
                  label={t('mcp.remoteStep5')}
                />
              </Step>
              <Step index={6} title={t('mcp.remoteStep6')}>
                <div className="overflow-hidden rounded-lg border border-border">
                  <table className="w-full text-start text-[12px]">
                    <thead className="bg-muted/50 text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
                      <tr>
                        <th scope="col" className="px-3 py-1.5 text-start font-semibold">
                          {t('mcp.headerName')}
                        </th>
                        <th scope="col" className="px-3 py-1.5 text-start font-semibold">
                          {t('mcp.headerValue')}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="border-t border-border">
                        <td className="px-3 py-1.5 font-mono text-foreground">Authorization</td>
                        <td className="px-3 py-1.5 font-mono text-foreground">
                          Bearer YOUR_KANBOT_MCP_API_KEY
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <p>{t('mcp.remoteNote')}</p>
              </Step>
            </ol>
          </SetupSection>

          <SetupSection
            title={t('mcp.toolsTitle')}
            description={t('mcp.toolsDescription')}
            icon={<SparklesIcon width={16} height={16} />}
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-border bg-muted/30 p-3">
                <p className="text-[13px] font-medium text-foreground">{t('mcp.toolsProjects')}</p>
                <p className="mt-1 text-[12px] leading-relaxed text-muted-foreground">
                  {t('mcp.toolsProjectsBody')}
                </p>
              </div>
              <div className="rounded-lg border border-border bg-muted/30 p-3">
                <p className="text-[13px] font-medium text-foreground">{t('mcp.toolsTodos')}</p>
                <p className="mt-1 text-[12px] leading-relaxed text-muted-foreground">
                  {t('mcp.toolsTodosBody')}
                </p>
              </div>
            </div>
          </SetupSection>

          <section className="rounded-xl border border-border bg-card p-4 shadow-[0_1px_2px_rgba(9,30,66,0.06)] sm:p-5">
            <h2 className="font-display text-base font-semibold tracking-tight text-foreground">
              {t('mcp.verifyTitle')}
            </h2>
            <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
              {t('mcp.verifyBody')}
            </p>
            <h3 className="mt-4 text-[13px] font-medium text-foreground">{t('mcp.troubleshootTitle')}</h3>
            <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
              {t('mcp.troubleshootBody')}
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
