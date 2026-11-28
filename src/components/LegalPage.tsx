import type { LegalPage as LegalPageContent } from "@/i18n/dictionaries/bg";

/** Renders a legal / information page from dictionary content (text is never HTML). */
export function LegalPage({
  content,
  updatedLabel,
  updated,
}: {
  content: LegalPageContent;
  updatedLabel: string;
  updated: string;
}) {
  return (
    <article className="max-w-2xl">
      <h1 className="text-3xl font-bold tracking-tight">{content.title}</h1>
      <p className="mt-2 text-sm text-muted">
        {updatedLabel}: {updated}
      </p>
      <p className="mt-4 text-lg">{content.intro}</p>
      {content.sections.map((section) => (
        <section key={section.heading} className="mt-8">
          <h2 className="text-xl font-bold">{section.heading}</h2>
          {section.paragraphs?.map((p) => (
            <p key={p} className="mt-3">
              {p}
            </p>
          ))}
          {section.list ? (
            <ul className="mt-3 list-disc space-y-2 pl-6">
              {section.list.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          ) : null}
          {section.table ? (
            <div className="mt-3 overflow-x-auto rounded-lg border border-slate-300 bg-white" tabIndex={0} role="region" aria-label={section.table.caption}>
              <table className="w-full min-w-[32rem] border-collapse text-left">
                <caption className="sr-only">{section.table.caption}</caption>
                <thead className="bg-slate-100">
                  <tr>
                    {section.table.headers.map((h) => (
                      <th key={h} scope="col" className="border-b border-slate-300 p-3 font-semibold">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {section.table.rows.map((row) => (
                    <tr key={row[0]} className="align-top">
                      {row.map((cell, i) =>
                        i === 0 ? (
                          <th key={cell} scope="row" className="border-b border-slate-200 p-3 font-semibold">
                            {cell}
                          </th>
                        ) : (
                          <td key={cell} className="border-b border-slate-200 p-3">
                            {cell}
                          </td>
                        ),
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </section>
      ))}
    </article>
  );
}
