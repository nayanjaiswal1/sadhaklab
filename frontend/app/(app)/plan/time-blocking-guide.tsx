export function TimeBlockingGuide() {
  return (
    <details className="card-base p-4 text-sm">
      <summary className="min-h-11 cursor-pointer content-center font-medium lg:min-h-0">How to plan a day</summary>
      <ol className="mt-3 list-decimal space-y-1.5 ps-5 text-muted-foreground">
        <li>Type a task in the capture box and press Catch. It lands in the Inbox.</li>
        <li>Press Plan it to move an Inbox task into the Backlog.</li>
        <li>Drag Backlog tasks to rank them, most important first.</li>
        <li>Drag a task onto the timeline, or click an empty time slot to add a block there.</li>
        <li>Drag a block&apos;s bottom edge to change its length, or drag it back to the Backlog to unschedule it.</li>
      </ol>
      <p className="mt-3 text-muted-foreground">
        Add about 20% to each estimate, and leave 15 to 30 minutes between demanding tasks.
      </p>
    </details>
  );
}
