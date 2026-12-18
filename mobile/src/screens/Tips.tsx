// Memory Tips: the same free facts as the website's Memory Tips pages, grouped by topic.
import { ChevronRight } from "lucide-react";
import { renderInlineMarkdown } from "@/lib/inline-markdown";
import { memoryTipsCategories } from "@/lib/memory-tips-data";
import { buttonClass } from "@/lib/ui";
import { navigate } from "../navigation";

export function Tips() {
  const total = memoryTipsCategories.reduce((sum, c) => sum + c.facts.length, 0);
  return (
    <div className="px-4 py-8">
      <h1 className="text-4xl font-normal tracking-tight">Memory Tips</h1>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
        {total} short facts from the mock tests, grouped by topic. Free, and they work without a connection.
      </p>
      <ul className="mt-6 border-t-2 border-foreground">
        {memoryTipsCategories.map((category) => (
          <li key={category.slug} className="border-b border-card-border">
            <button
              type="button"
              onClick={() => navigate({ name: "tipCategory", slug: category.slug })}
              className="flex min-h-16 w-full cursor-pointer items-center gap-3 py-3 text-left"
            >
              <span className="flex-1">
                <span className="block font-medium">{category.name}</span>
                <span className="block text-sm text-muted-foreground">{category.facts.length} facts</span>
              </span>
              <ChevronRight size={18} className="shrink-0 text-muted-foreground" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function TipCategory({ slug }: { slug: string }) {
  const category = memoryTipsCategories.find((c) => c.slug === slug);
  if (!category) {
    return (
      <div className="px-4 py-8">
        <button type="button" onClick={() => navigate({ name: "tips" })} className={buttonClass("secondary", "md")}>
          Back to Memory Tips
        </button>
      </div>
    );
  }
  return (
    <div className="px-4 py-8">
      <button
        type="button"
        onClick={() => navigate({ name: "tips" })}
        className="-ml-2 flex min-h-11 items-center px-2 text-sm font-medium text-muted-foreground"
      >
        ← All topics
      </button>
      <h1 className="mt-2 text-4xl font-normal tracking-tight">{category.name}</h1>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{category.description}</p>
      <ul className="mt-6 space-y-3">
        {category.facts.map((fact, i) => (
          <li key={i} className="rounded-card border border-card-border bg-card p-4 text-sm leading-relaxed">
            {renderInlineMarkdown(fact)}
          </li>
        ))}
      </ul>
    </div>
  );
}
