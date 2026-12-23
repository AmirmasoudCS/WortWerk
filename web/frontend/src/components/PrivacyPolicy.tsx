const ISSUES_URL = "https://github.com/AmirmasoudCS/WortWerk/issues";

const SECTIONS = [
  {
    title: "What is stored",
    text: [
      "Your username and display name.",
      "Your password, only as a salted hash. Nobody can read it, not even the owner.",
      "A hash of your recovery code.",
      "Every answer you give: the word, the article you chose, whether it was right, how long it took and when.",
      "Your rounds, points, achievements, quest rewards, chosen titles and cosmetics, and your daily goal.",
      "The name of your time zone (for example Europe/Berlin), used for streaks and quests.",
    ],
  },
  {
    title: "What is not stored",
    text: [
      "No email address, phone number or real name is needed.",
      "No location, no advertising and no third-party tracking or analytics.",
    ],
  },
  {
    title: "On your device",
    text: [
      "The app keeps a login token and your settings (theme, colour, round size) in your browser's storage. It uses no cookies.",
    ],
  },
  {
    title: "Where it lives and who can see it",
    text: [
      "The app runs on Render and the database on Neon, both in Frankfurt, Germany.",
      "WortWerk is a personal project. The owner can technically access the database to run and fix the app, and will not share or sell your data.",
    ],
  },
  {
    title: "Deleting your data",
    text: [
      "Profile → Delete account removes your profile and all your progress straight away.",
      "Backups kept by the owner may still contain your data for about 30 days.",
    ],
  },
  {
    title: "Questions",
    text: [],
  },
];

export default function PrivacyPolicy() {
  return (
    <div className="space-y-5">
      <h2 className="text-xl font-bold">Privacy</h2>

      {SECTIONS.map((section) => (
        <section key={section.title} className="space-y-2">
          <h3 className="font-semibold">{section.title}</h3>

          {section.text.length > 0 && (
            <ul className="list-disc space-y-1 pl-5 text-stone-600 dark:text-stone-300">
              {section.text.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          )}

          {section.title === "Questions" && (
            <p className="text-stone-600 dark:text-stone-300">
              Open an issue on{" "}
              <a href={ISSUES_URL} target="_blank" rel="noreferrer" className="underline">
                GitHub
              </a>
              . Issues are public, so never post a password or a recovery code there.
            </p>
          )}
        </section>
      ))}
    </div>
  );
}