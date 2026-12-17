import type { ActiveCosmetics, User } from "../api";
import { bannerStyle } from "../cosmetics";
import Icon from "./Icon";

type Props = {
  user: User;
  since: string;
  cosmetics: ActiveCosmetics | null;
};

/** The top of the profile: the banner, the name, the emblem and the title. */
export default function ProfileHeader({ user, since, cosmetics }: Props) {
  const banner = cosmetics?.banner.id ?? "dawn";
  const emblem = cosmetics?.emblem ?? null;
  const title = cosmetics?.title ?? null;

  return (
    <section className="overflow-hidden rounded-2xl border border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900">
      <div
        aria-hidden="true"
        data-banner={banner}
        className={`h-20 bg-gradient-to-br ${bannerStyle(banner)}`}
      />

      <div className="-mt-9 flex items-end gap-4 px-5 pb-5">
        <div className="flex h-[4.5rem] w-[4.5rem] shrink-0 items-center justify-center rounded-full bg-accent text-3xl font-bold text-accent-fg ring-4 ring-white dark:ring-stone-900">
          {user.display_name.charAt(0).toUpperCase()}
        </div>

        <div className="min-w-0 pb-0.5">
          <div className="flex items-center gap-2">
            <h1 className="truncate text-xl font-bold">{user.display_name}</h1>
            {emblem && (
              <span
                role="img"
                aria-label={`Emblem: ${emblem.name}`}
                className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-accent/15 text-accent-text"
              >
                <Icon name={emblem.icon ?? "star"} className="h-4 w-4" />
              </span>
            )}
          </div>

          {title && (
            <p
              lang="de"
              title={title.detail ?? undefined}
              className="text-sm font-semibold text-accent-text"
            >
              {title.name}
            </p>
          )}

          <p className="truncate text-sm text-stone-500 dark:text-stone-400">
            @{user.username}
            {since ? ` · since ${since}` : ""}
          </p>
        </div>
      </div>
    </section>
  );
}