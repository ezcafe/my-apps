"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import {
  useEffect,
  useRef,
  useSyncExternalStore,
  type ReactNode,
  type SVGProps,
} from "react";
import {
  useAppHeaderActions,
  useAppHeaderOverride,
} from "@/components/app-header-override";
import { PageHeading, PageHeadingSkeleton } from "@/components/page-heading";
import { Popover } from "@/components/ui/popover";
import { buttonClassName } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import {
  isShellNavActive,
  shellNavItems,
  type ShellNavIconId,
  type ShellNavItem,
} from "@/lib/features/registry";
import { parseMoneyHomeView, type MoneyHomeView } from "@/lib/money-home-url";
import { resolveMoneyAppHeader } from "@/lib/money-app-header";
import { SHELL_FULL_SPAN } from "@/lib/shell-layout";
import {
  APP_NAV_GROUP_LABELS,
  APP_SECTION_NAV,
  APP_SECTION_ORDER,
  appSectionItemsByGroup,
  resolveAppSectionFromPath,
  visibleAppSectionItems,
  isAppSectionNavItemActive,
  type AppSectionKey,
  type AppSectionTabIconId,
} from "@/lib/app-section-nav";
import {
  useMoneySectionTabVisibility,
  type MoneyOptionalSectionTabKey,
} from "@/lib/money-section-tab-visibility";
import { useMoneyMenuPageActions } from "@/lib/money-menu-page-actions";
import { IconBaby } from "@/components/icons/icon-baby";
import { IconFoods } from "@/components/icons/icon-foods";
import {
  IconBabyActivities,
  IconBabyDiaper,
  IconBabyFeed,
  IconBabyHome,
  IconBabyInsights,
  IconBabyMeasure,
  IconBabyPump,
  IconBabySettings,
  IconBabySleep,
  IconBabyVaccine,
} from "@/components/icons/icon-baby-nav";
import {
  shellItemLabel,
  useBabyNavLabel,
} from "@/components/use-baby-nav-label";

/**
 * Menu open store shared across MoneyAppMenu remounts (ledger refresh /
 * header sync). useState alone resets when the trigger remounts mid-click.
 */
let appMenuOpenStore = false;
const appMenuOpenListeners = new Set<() => void>();

function subscribeAppMenuOpen(onStoreChange: () => void): () => void {
  appMenuOpenListeners.add(onStoreChange);
  return () => {
    appMenuOpenListeners.delete(onStoreChange);
  };
}

function getAppMenuOpenSnapshot(): boolean {
  return appMenuOpenStore;
}

function setAppMenuOpenStore(next: boolean): void {
  if (appMenuOpenStore === next) return;
  appMenuOpenStore = next;
  for (const listener of appMenuOpenListeners) listener();
}

type MoneySectionTabIconId = AppSectionTabIconId;

function IconMenu(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden {...props}>
      <path
        d="M4 7h16M4 12h16M4 17h16"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function IconNew(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden {...props}>
      <path
        d="M12 5v14M5 12h14"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function IconAnalytics(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden {...props}>
      <path
        d="M4 19V5M10 19V9M16 19v-6M22 19V3"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconSpending(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden {...props}>
      <path
        d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconBills(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden {...props}>
      <path
        d="M6 2h12a2 2 0 0 1 2 2v16l-4-2-4 2-4-2-4 2V4a2 2 0 0 1 2-2Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M8 7h8M8 11h8M8 15h5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function IconSavings(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden {...props}>
      <path
        d="M19 11c0 5-7 9-7 9s-7-4-7-9a7 7 0 0 1 14 0Z"
        stroke="currentColor"
        strokeWidth="2"
      />
      <path
        d="M12 11v3"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function IconLoans(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden {...props}>
      <path
        d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconInvestments(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden {...props}>
      <path
        d="M3 17l6-6 4 4 8-10"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M17 5h4v4"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconInstruments(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden {...props}>
      <path
        d="M20.59 13.41 13.42 20.58a2 2 0 0 1-2.83 0L2 12V4a2 2 0 0 1 2-2h8l8.59 8.59a2 2 0 0 1 0 2.82Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M7 7h.01"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function IconImport(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden {...props}>
      <path
        d="M12 3v12m0 0 4-4m-4 4-4-4M4 21h16"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconSettings(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden {...props}>
      <path
        d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z"
        stroke="currentColor"
        strokeWidth="2"
      />
      <path
        d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconHelp(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden {...props}>
      <path
        d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M12 17h.01"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconMoney(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden {...props}>
      <rect
        x="3"
        y="5"
        width="18"
        height="14"
        rx="2"
        stroke="currentColor"
        strokeWidth="2"
      />
      <path
        d="M3 10h18M7 15h2m2 0h2"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function IconSignIn(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden {...props}>
      <path
        d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconSignOut(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden {...props}>
      <path
        d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const moneySectionTabIcons: Record<
  MoneySectionTabIconId,
  (props: SVGProps<SVGSVGElement>) => ReactNode
> = {
  new: IconNew,
  analytics: IconAnalytics,
  spending: IconSpending,
  bills: IconBills,
  savings: IconSavings,
  loans: IconLoans,
  investments: IconInvestments,
  instruments: IconInstruments,
  import: IconImport,
  settings: IconSettings,
  baby: IconBaby,
  babyHome: IconBabyHome,
  babyInsights: IconBabyInsights,
  babyActivities: IconBabyActivities,
  babyFeed: IconBabyFeed,
  babyPump: IconBabyPump,
  babySleep: IconBabySleep,
  babyDiaper: IconBabyDiaper,
  babyMeasure: IconBabyMeasure,
  babyVaccine: IconBabyVaccine,
  babySettings: IconBabySettings,
};

const shellMenuIcons: Record<
  ShellNavIconId,
  (props: SVGProps<SVGSVGElement>) => ReactNode
> = {
  money: IconMoney,
  savings: IconSavings,
  investment: IconInvestments,
  loans: IconLoans,
  baby: IconBaby,
  foods: IconFoods,
  help: IconHelp,
  settings: IconSettings,
};

const menuItemClassName = (active: boolean) =>
  cn(
    "relative flex min-h-11 items-center gap-2.5 rounded-[var(--radius-sm)] px-3 py-2.5 text-sm font-medium transition-colors duration-200 nav-current-marker focus-visible:outline focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
    active
      ? "bg-muted-surface text-foreground"
      : "text-muted hover:bg-muted-surface hover:text-foreground",
  );

/** Shell/core items (Help, Settings) — not duplicated in product nav. */
const moneyMenuShellItems: ShellNavItem[] = shellNavItems.filter(
  (item) => item.kind === "core",
);

const appSwitcherIcon: Record<AppSectionKey, AppSectionTabIconId> = {
  money: "spending",
  investments: "investments",
  loans: "loans",
  baby: "baby",
};

function MenuSectionLabel({ children }: { children: ReactNode }) {
  return (
    <p className="px-3 pb-0.5 pt-2 text-sm font-semibold tracking-wide text-muted first:pt-0">
      {children}
    </p>
  );
}

/**
 * Close the menu after the click turn. Sync close unmounts the popover panel
 * mid-click and can cancel Next.js soft-nav before the route commits (menu
 * stays open, URL unchanged — seen in Baby Insights e2e).
 */
function deferMenuClose(onNavigate: () => void): void {
  queueMicrotask(onNavigate);
}

function MoneyAppMenuNavLink({
  href,
  label,
  icon,
  active,
  onNavigate,
}: {
  href: string;
  label: string;
  icon: MoneySectionTabIconId;
  active: boolean;
  onNavigate: () => void;
}) {
  const Icon = moneySectionTabIcons[icon];

  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      onClick={() => deferMenuClose(onNavigate)}
      className={menuItemClassName(active)}
    >
      <Icon className="size-5 shrink-0" />
      {label}
    </Link>
  );
}

function AppSectionNavPanel({
  appKey,
  pathname,
  moneyHomeView,
  isTabVisible,
  onNavigate,
  showAppHeading = false,
}: {
  appKey: AppSectionKey;
  pathname: string;
  moneyHomeView?: MoneyHomeView;
  isTabVisible: (key: MoneyOptionalSectionTabKey | undefined) => boolean;
  onNavigate: () => void;
  /** When groups are labeled, keep false to avoid a second app title. */
  showAppHeading?: boolean;
}) {
  const config = APP_SECTION_NAV[appKey];
  const items = visibleAppSectionItems(appKey, isTabVisible);
  const groups = appSectionItemsByGroup(items);

  return (
    <nav className="flex flex-col" aria-label={`${config.label} sections`}>
      {showAppHeading ? <MenuSectionLabel>{config.label}</MenuSectionLabel> : null}
      {groups.flatMap(({ group, items: groupItems }) => [
        <MenuSectionLabel key={`label-${group}`}>
          {APP_NAV_GROUP_LABELS[group]}
        </MenuSectionLabel>,
        ...groupItems.map(({ href, label, icon, exact }) => (
          <MoneyAppMenuNavLink
            key={href}
            href={href}
            label={label}
            icon={icon}
            active={isAppSectionNavItemActive(pathname, href, exact, moneyHomeView)}
            onNavigate={onNavigate}
          />
        )),
      ])}
    </nav>
  );
}

function appSectionDisplayLabel(
  appKey: AppSectionKey,
  babyLabel: string,
): string {
  return appKey === "baby" ? babyLabel : APP_SECTION_NAV[appKey].label;
}

function OtherAppsJumpLinks({
  currentApp,
  onNavigate,
}: {
  currentApp: AppSectionKey;
  onNavigate: () => void;
}) {
  const babyLabel = useBabyNavLabel();
  const others = APP_SECTION_ORDER.filter((key) => key !== currentApp);
  if (others.length === 0) return null;

  return (
    <nav className="flex flex-col" aria-label="Other apps">
      <MenuSectionLabel>Other apps</MenuSectionLabel>
      {others.map((appKey) => {
        const config = APP_SECTION_NAV[appKey];
        const Icon = moneySectionTabIcons[appSwitcherIcon[appKey]];

        return (
          <Link
            key={appKey}
            href={config.homeHref}
            onClick={() => deferMenuClose(onNavigate)}
            className={menuItemClassName(false)}
          >
            <Icon className="size-5 shrink-0" />
            {appSectionDisplayLabel(appKey, babyLabel)}
          </Link>
        );
      })}
    </nav>
  );
}

function MenuFooterLink({
  item,
  onNavigate,
}: {
  item: ShellNavItem;
  onNavigate: () => void;
}) {
  const pathname = usePathname();
  const active = isShellNavActive(item, pathname);
  const Icon = shellMenuIcons[item.icon];
  const babyLabel = useBabyNavLabel(item.label);
  const label = shellItemLabel(item, babyLabel);

  return (
    <Link
      href={item.href}
      onClick={() => {
        deferMenuClose(onNavigate);
      }}
      aria-current={active ? "page" : undefined}
      className={menuItemClassName(active)}
    >
      <Icon className="size-5 shrink-0" />
      {label}
    </Link>
  );
}

function MoneyMenuAuth({ onNavigate }: { onNavigate: () => void }) {
  const { status } = useSession();

  if (status === "authenticated") {
    return (
      <button
        type="button"
        className={cn(menuItemClassName(false), "w-full text-left")}
        onClick={() => {
          onNavigate();
          signOut({ redirectTo: "/login" });
        }}
      >
        <IconSignOut className="size-5 shrink-0" />
        Sign out
      </button>
    );
  }

  return (
    <Link
      href="/login"
      onClick={() => deferMenuClose(onNavigate)}
      className={menuItemClassName(false)}
    >
      <IconSignIn className="size-5 shrink-0" />
      Sign in
    </Link>
  );
}

/**
 * Context-first app hamburger: current app grouped by task (Browse / Review /
 * Capture / Configure), other apps under an Other apps label, workspace footer.
 * Page actions sit at the top when registered. Config: {@link APP_SECTION_NAV}.
 */
export function MoneyAppMenu({ moneyHomeView }: { moneyHomeView?: MoneyHomeView }) {
  const pathname = usePathname();
  const pageActions = useMoneyMenuPageActions();
  const { isTabVisible } = useMoneySectionTabVisibility();
  const currentApp = resolveAppSectionFromPath(pathname);
  const babyLabel = useBabyNavLabel();
  const open = useSyncExternalStore(
    subscribeAppMenuOpen,
    getAppMenuOpenSnapshot,
    () => false,
  );
  const setOpen = setAppMenuOpenStore;
  const prevPathRef = useRef(pathname);

  // Close on route change in an effect — render-phase setState can race the
  // open click on heavy Money pages and leave aria-expanded stuck false.
  useEffect(() => {
    if (prevPathRef.current === pathname) return;
    prevPathRef.current = pathname;
    setAppMenuOpenStore(false);
  }, [pathname]);

  const close = () => setOpen(false);
  const menuLabel = currentApp
    ? `Open ${appSectionDisplayLabel(currentApp, babyLabel)} menu`
    : "Open app menu";

  return (
    <Popover
      align="start"
      aria-label={menuLabel}
      open={open}
      onOpenChange={setOpen}
      trigger={<IconMenu className="size-5" />}
      triggerClassName="fx-hit-40 size-10 shrink-0 p-0"
      className="flex max-h-[min(70dvh,calc(100dvh-6rem))] min-w-[min(100vw-2rem,20rem)] flex-col p-1.5"
    >
      <div className="min-h-0 flex-1 overflow-y-auto">
        {pageActions.length > 0 ? (
          <>
            <div className="flex flex-col" role="group" aria-label="Page actions">
              {pageActions.map((action) => (
                <button
                  key={action.id}
                  type="button"
                  className={cn(
                    menuItemClassName(false),
                    "w-full text-left",
                    action.variant === "danger" &&
                      "text-[var(--destructive-muted-text)] hover:bg-[var(--destructive-muted-bg)] hover:text-[var(--destructive-muted-text)]",
                  )}
                  onClick={() => {
                    close();
                    action.onSelect();
                  }}
                >
                  {action.label}
                </button>
              ))}
            </div>
            <div
              role="separator"
              aria-hidden
              className="my-1.5 border-t border-border"
            />
          </>
        ) : null}

        {currentApp != null ? (
          <>
            <AppSectionNavPanel
              appKey={currentApp}
              pathname={pathname}
              moneyHomeView={moneyHomeView}
              isTabVisible={isTabVisible}
              onNavigate={close}
              showAppHeading={false}
            />
            <div
              role="separator"
              aria-hidden
              className="my-1.5 border-t border-border"
            />
            <OtherAppsJumpLinks currentApp={currentApp} onNavigate={close} />
          </>
        ) : (
          <nav className="flex flex-col" aria-label="Apps">
            {APP_SECTION_ORDER.map((appKey) => {
              const config = APP_SECTION_NAV[appKey];
              const Icon = moneySectionTabIcons[appSwitcherIcon[appKey]];
              return (
                <Link
                  key={appKey}
                  href={config.homeHref}
                  onClick={() => deferMenuClose(close)}
                  className={menuItemClassName(false)}
                >
                  <Icon className="size-5 shrink-0" />
                  {appSectionDisplayLabel(appKey, babyLabel)}
                </Link>
              );
            })}
          </nav>
        )}
      </div>

      <div
        role="separator"
        aria-hidden
        className="my-1.5 shrink-0 border-t border-border"
      />

      <nav className="flex shrink-0 flex-col" aria-label="Workspace">
        {moneyMenuShellItems
          .filter((item) => currentApp !== "money" || item.id !== "settings")
          .map((item) => (
            <MenuFooterLink key={item.id} item={item} onNavigate={close} />
          ))}
        <MoneyMenuAuth onNavigate={close} />
      </nav>
    </Popover>
  );
}

export function MoneyAddLink({
  href,
  label,
  text = label,
}: {
  href: string;
  label: string;
  text?: string;
}) {
  return (
    <Link
      href={href}
      aria-label={label}
      title={label}
      className={buttonClassName({
        variant: "ghost",
        hasLeading: true,
        className: "shrink-0 text-accent",
      })}
    >
      <IconNew className="size-5 shrink-0" />
      <span>{text}</span>
    </Link>
  );
}

/**
 * Unified Money page heading (Tailwind Plus + {@link MoneyAppMenu}).
 * Detail pages refine title/crumbs via {@link useSetAppHeader}.
 */
export function MoneySectionTabs() {
  const pathname = usePathname();
  const override = useAppHeaderOverride();
  /** Page-registered actions (details toggle); compose with CTA — do not replace. */
  const headerActions = useAppHeaderActions();
  const view = parseMoneyHomeView(useSearchParams().get("view"));
  const resolved = resolveMoneyAppHeader(pathname, view);

  const title = override?.title ?? resolved.title;
  const breadcrumbs =
    override?.breadcrumbs ?? resolved.breadcrumbs;
  const description = override?.description;
  const meta = override?.meta;
  const cta =
    override != null && "cta" in override
      ? override.cta ?? null
      : resolved.cta;

  const statement = pathname === "/money" && !view;
  const entityAdd = pathname === "/money/accounts" || pathname === "/money/categories";
  const quietAdd = statement || pathname === "/money/transactions" || entityAdd;
  const actions =
    cta || headerActions ? (
      <>
        {cta && quietAdd ? (
          <MoneyAddLink href={cta.href} label={cta.label} text={entityAdd ? cta.label : "Add"} />
        ) : cta ? (
          <Link
            href={cta.href}
            aria-label={cta.label}
            title={cta.label}
            className={buttonClassName({
              responsiveIconOnly: true,
              hasLeading: true,
              className: "shrink-0",
            })}
          >
            <IconNew className="size-5 shrink-0" />
            <span className="hidden sm:inline">{cta.label}</span>
          </Link>
        ) : null}
        {headerActions}
      </>
    ) : null;

  return (
    <PageHeading
      className={cn(SHELL_FULL_SPAN, statement && "mx-auto w-full max-w-4xl border-0 pb-0")}
      leading={<MoneyAppMenu moneyHomeView={view} />}
      title={title}
      description={description}
      meta={meta}
      breadcrumbs={breadcrumbs}
      actions={actions}
    />
  );
}

/** Loading placeholder matching {@link MoneySectionTabs} (icon menu + optional title). */
export function MoneySectionChromeSkeleton({
  showTitle = true,
}: {
  showTitle?: boolean;
}) {
  return <PageHeadingSkeleton className={SHELL_FULL_SPAN} showTitle={showTitle} />;
}
