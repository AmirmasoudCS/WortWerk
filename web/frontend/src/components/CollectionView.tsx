import { useCallback, useEffect, useState } from "react";
import type { ReactNode } from "react";

import { ApiError, getCosmetics, saveCosmetics } from "../api";
import type { Cosmetic, CosmeticsData, EquippedCosmetics } from "../api";
import {
  COSMETIC_SECTIONS,
  SECTION_TITLES,
  bannerStyle,
  countUnlocked,
  itemsOfType,
} from "../cosmetics";
import { UNLOCKABLE_ACCENTS } from "../preferences";
import Icon from "./Icon";

type Equippable = keyof EquippedCosmetics;

type Props = {
  onUnauthorized: () => void;
};

type Phase = "loading" | "ready" | "error";

const TILE_BASE =
  "relative flex w-full items-center gap-3 rounded-xl border p-3 text-left active:scale-[0.98] disabled:active:scale-100";

function tileClasses(selected: boolean, locked: boolean): string {
  if (selected) {
    return `${TILE_BASE} border-accent bg-accent/10`;
  }

  if (locked) {
    return `${TILE_BASE} border-stone-200 bg-stone-50 text-stone-500 dark:border-stone-800 dark:bg-stone-900/50 dark:text-stone-400`;
  }

  return `${TILE_BASE} border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900`;
}

type TileProps = {
  selected: boolean;
  locked: boolean;
  disabled: boolean;
  onSelect: () => void;
  children: ReactNode;
  leading?: ReactNode;
  hint?: string;
};

function Tile({ selected, locked, disabled, onSelect, children, leading, hint }: TileProps) {
  return (
    <button
      type="button"
      onClick={onSelect}
      disabled={locked || disabled}
      aria-pressed={selected}
      className={tileClasses(selected, locked)}
    >
      {leading}
      <span className="min-w-0 flex-1">
        {children}
        {locked && hint && <LockHint hint={hint} />}
      </span>
      {selected && <Icon name="check" className="ml-auto h-5 w-5 shrink-0 text-accent-text" />}
    </button>
  );
}

/** How to unlock an item, on its own line so it never covers the name. */
function LockHint({ hint }: { hint: string }) {
  return (
    <span className="mt-1 flex items-start gap-1 text-xs">
      <Icon name="lock" className="mt-px h-3.5 w-3.5 shrink-0" />
      {hint}
    </span>
  );
}

export default function CollectionView({ onUnauthorized }: Props) {
  const [data, setData] = useState<CosmeticsData | null>(null);
  const [phase, setPhase] = useState<Phase>("loading");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  const load = useCallback(async () => {
    setPhase("loading");
    setError("");

    try {
      setData(await getCosmetics());
      setPhase("ready");
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        onUnauthorized();
        return;
      }

      setError(caught instanceof Error ? caught.message : "Something went wrong.");
      setPhase("error");
    }
  }, [onUnauthorized]);

  useEffect(() => {
    void load();
  }, [load]);

  async function equip(kind: Equippable, id: string | null) {
    setSaving(true);
    setSaveError("");

    const changes: Partial<EquippedCosmetics> = {};

    changes[kind] = id;

    try {
      setData(await saveCosmetics(changes));
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        onUnauthorized();
        return;
      }

      setSaveError(caught instanceof Error ? caught.message : "Something went wrong.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-md px-5 pt-4 pb-6 md:max-w-2xl md:px-8 md:pb-8">
      <h1 className="text-2xl font-bold">Collection</h1>

      {phase === "loading" && (
        <p className="mt-6 text-center text-stone-500 dark:text-stone-400">Loading collection…</p>
      )}

      {phase === "error" && (
        <div className="mt-6 space-y-3 text-center">
          <p role="alert" className="font-medium text-die dark:text-rose-400">
            {error}
          </p>
          <button
            type="button"
            onClick={() => void load()}
            className="rounded-xl bg-accent px-5 py-3 font-semibold text-accent-fg active:scale-95"
          >
            Try again
          </button>
        </div>
      )}

      {phase === "ready" && data && (
        <>
          <section
            aria-label="Your profile"
            className="mt-4 overflow-hidden rounded-2xl border border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900"
          >
            <div
              aria-hidden="true"
              data-banner={data.active.banner.id}
              className={`h-14 bg-gradient-to-br ${bannerStyle(data.active.banner.id)}`}
            />
            <div className="flex items-center gap-3 px-4 py-3">
              {data.active.emblem ? (
                <span
                  role="img"
                  aria-label={`Emblem: ${data.active.emblem.name}`}
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accent/15 text-accent-text"
                >
                  <Icon name={data.active.emblem.icon ?? "star"} className="h-5 w-5" />
                </span>
              ) : (
                <span className="text-sm text-stone-500 dark:text-stone-400">No emblem</span>
              )}
              <p lang="de" className="font-semibold text-accent-text">
                {data.active.title?.name ?? ""}
              </p>
            </div>
          </section>

          {saveError && (
            <p role="alert" className="mt-3 font-medium text-die dark:text-rose-400">
              {saveError}
            </p>
          )}

          <div className="mt-6 space-y-8">
            {COSMETIC_SECTIONS.map((kind) => {
              const items = itemsOfType(data.items, kind);

              return (
                <section key={kind} aria-labelledby={`collection-${kind}`}>
                  <h2
                    id={`collection-${kind}`}
                    className="flex items-baseline gap-2 text-sm font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400"
                  >
                    {SECTION_TITLES[kind]}
                    <span className="font-normal normal-case tracking-normal">
                      {countUnlocked(items)}/{items.length}
                    </span>
                  </h2>

                  {kind === "accent" ? (
                    <AccentList items={items} />
                  ) : (
                    <ul className="mt-3 grid gap-2 md:grid-cols-2">
                      {kind === "title" && (
                        <li>
                          <Tile
                            selected={data.equipped.title === null}
                            locked={false}
                            disabled={saving}
                            onSelect={() => void equip("title", null)}
                          >
                            <span className="block font-semibold">Automatic</span>
                            <span className="block text-xs text-stone-500 dark:text-stone-400">
                              Your highest level title
                            </span>
                          </Tile>
                        </li>
                      )}

                      {kind === "emblem" && (
                        <li>
                          <Tile
                            selected={data.equipped.emblem === null}
                            locked={false}
                            disabled={saving}
                            onSelect={() => void equip("emblem", null)}
                          >
                            <span className="font-semibold">No emblem</span>
                          </Tile>
                        </li>
                      )}

                      {items.map((item) => (
                        <li key={item.id}>
                          <ItemTile
                            item={item}
                            kind={kind}
                            equipped={data.equipped}
                            active={data.active.banner.id}
                            disabled={saving}
                            onEquip={(id) => void equip(kind, id)}
                          />
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              );
            })}
          </div>
        </>
      )}
    </main>
  );
}

type ItemTileProps = {
  item: Cosmetic;
  kind: Exclude<Cosmetic["type"], "accent">;
  equipped: EquippedCosmetics;
  active: string;
  disabled: boolean;
  onEquip: (id: string) => void;
};

function ItemTile({ item, kind, equipped, active, disabled, onEquip }: ItemTileProps) {
  const selected =
    kind === "banner" ? active === item.id : equipped[kind] === item.id;

  return (
    <Tile
      selected={selected}
      locked={!item.unlocked}
      disabled={disabled}
      onSelect={() => onEquip(item.id)}
      hint={item.hint}
      leading={
        <>
          {kind === "emblem" && (
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accent/15 text-accent-text">
              <Icon name={item.icon ?? "star"} className="h-5 w-5" />
            </span>
          )}
          {kind === "banner" && (
            <span
              aria-hidden="true"
              className={`h-9 w-14 shrink-0 rounded-lg bg-gradient-to-br ${bannerStyle(item.id)}`}
            />
          )}
        </>
      }
    >
      <span lang={kind === "title" ? "de" : undefined} className="block font-semibold">
        {item.name}
      </span>
      {item.detail && (
        <span className="block text-xs text-stone-500 dark:text-stone-400">{item.detail}</span>
      )}
    </Tile>
  );
}

function AccentList({ items }: { items: Cosmetic[] }) {
  return (
    <>
      <ul className="mt-3 grid gap-2 md:grid-cols-2">
        {items.map((item) => {
          const swatch = UNLOCKABLE_ACCENTS.find((accent) => accent.id === item.id);

          return (
            <li
              key={item.id}
              className="flex items-center gap-3 rounded-xl border border-stone-200 p-3 dark:border-stone-800"
            >
              <span
                aria-hidden="true"
                className={`h-8 w-8 shrink-0 rounded-full ${item.unlocked ? "" : "opacity-40"}`}
                style={{ backgroundColor: swatch?.color ?? "#78716c" }}
              />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{item.name}</span>
                <span className="block text-stone-500 dark:text-stone-400">
                  {item.unlocked ? (
                    <span className="mt-1 block text-xs">Unlocked</span>
                  ) : (
                    <LockHint hint={item.hint} />
                  )}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-xs text-stone-500 dark:text-stone-400">
        Choose an unlocked colour on the Profile tab, under Appearance.
      </p>
    </>
  );
}