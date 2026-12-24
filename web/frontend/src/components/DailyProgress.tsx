type Props = {
  answered: number;
  goal: number;
};

/** Today's answers against the daily goal, in the accent colour. */
export default function DailyProgress({ answered, goal }: Props) {
  const shown = Math.min(answered, goal);
  const percent = Math.round((shown / goal) * 100);

  return (
    <div>
      <p className="text-2xl font-bold">
        {answered} / {goal} answers
      </p>

      <div
        role="progressbar"
        aria-label="Daily goal"
        aria-valuemin={0}
        aria-valuemax={goal}
        aria-valuenow={shown}
        className="mt-2 h-2.5 overflow-hidden rounded-full bg-stone-100 dark:bg-stone-800"
      >
        <div className="h-full rounded-full bg-accent" style={{ width: `${percent}%` }} />
      </div>

      {answered >= goal && (
        <p className="mt-2 font-medium text-accent-text">Daily goal reached. Well done!</p>
      )}
    </div>
  );
}