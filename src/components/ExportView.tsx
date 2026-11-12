import { useEffect, useState } from "react";
import type { CardDoc, PanelKey } from "../types";
import { PANEL_LABEL } from "../lib/checks";
import type { Issue } from "../lib/checks";
import type { Assets } from "../lib/renderer";
import { renderPanelThumb } from "../lib/thumb";

interface Props {
  doc: CardDoc;
  assets: Assets;
  issues: Issue[];
  lastExport: { kind: "pdf" | "png"; at: number } | null;
  onEdit: () => void;
  onPickIssue: (issue: Issue) => void;
  onRestart: () => void;
  onExportPdf: () => void;
  onExportPng: () => void;
}

const PANELS: PanelKey[] = ["front", "insideLeft", "insideRight", "back"];

export default function ExportView({
  doc,
  assets,
  issues,
  lastExport,
  onEdit,
  onPickIssue,
  onRestart,
  onExportPdf,
  onExportPng,
}: Props) {
  const [thumbnails, setThumbnails] = useState<
    Partial<Record<PanelKey, string>>
  >({});

  const errors = issues.filter((issue) => issue.level === "error");
  const warnings = issues.filter((issue) => issue.level === "warn");

  useEffect(() => {
    let active = true;

    (async () => {
      const next: Partial<Record<PanelKey, string>> = {};

      for (const panel of PANELS) {
        next[panel] = await renderPanelThumb(doc, panel, 460, assets);
      }

      if (active) {
        setThumbnails(next);
      }
    })();

    return () => {
      active = false;
    };
  }, [doc, assets]);

  return (
    <div className="export-page">
      <header className="nav">
        <div className="nav-inner">
          <button className="brand" type="button" onClick={onRestart}>
            <span className="brand-mark" aria-hidden />
            Campus Card
          </button>

          <div className="spacer" />

          <button className="btn ghost" type="button" onClick={onEdit}>
            ← Back to editor
          </button>
        </div>
      </header>

      <main className="export-body">
        <div className="export-head">
          <h1>Final check</h1>
          <p className="lede">
            These are the four panels as they will appear once the card is folded.
            Check them over, then export the print file.
          </p>
        </div>

        <div className="export-layout">
          <section className="export-previews">
            {PANELS.map((panel) => (
              <figure key={panel} className="export-card">
                <div className="thumb">
                  {thumbnails[panel] ? (
                    <img src={thumbnails[panel]} alt={PANEL_LABEL[panel]} />
                  ) : (
                    <div className="thumb-skeleton" />
                  )}
                </div>
                <figcaption>{PANEL_LABEL[panel]}</figcaption>
              </figure>
            ))}
          </section>

          <aside className="export-side">
            <section className="side-block">
              <h2>
                Checks
                {issues.length === 0 ? (
                  <span className="ok">All clear</span>
                ) : (
                  <span className="count">
                    {errors.length} to fix · {warnings.length} to review
                  </span>
                )}
              </h2>

              {issues.length === 0 ? (
                <p className="hint">
                  Text sits inside the safe area and photos are sharp enough.
                </p>
              ) : (
                <ul className="issues">
                  {issues.map((issue) => (
                    <li key={issue.key} className={issue.level}>
                      <button type="button" onClick={() => onPickIssue(issue)}>
                        <strong>{issue.title}</strong>
                        <span className="where">{PANEL_LABEL[issue.panel]}</span>
                        <span className="detail">{issue.detail}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="side-block">
              <h2>Export</h2>

              <button className="btn primary block" type="button" onClick={onExportPdf}>
                Download print-ready PDF
              </button>
              <p className="hint">
                A5 folded card · two A4 pages · 300 DPI · 3 mm bleed · trim marks and
                fold mark included
              </p>

              <button className="btn block" type="button" onClick={onExportPng}>
                Download this panel as PNG
              </button>
              <p className="hint">
                A 300 DPI image of the panel you were editing, ready to send in a
                message.
              </p>

              {lastExport && (
                <div className="export-done">
                  <strong>
                    {lastExport.kind === "pdf" ? "PDF" : "PNG"} generated
                  </strong>
                  <span>Check your browser downloads</span>
                </div>
              )}
            </section>

            <section className="side-block">
              <h2>Printing tips</h2>
              <ul className="tips">
                <li>Paper size A4, landscape</li>
                <li>Scale: actual size — not “fit to page”</li>
                <li>Print double-sided, flip on the short edge</li>
                <li>Trim along the marks, then fold down the centre line</li>
              </ul>
            </section>

            <button className="btn ghost block" type="button" onClick={onRestart}>
              Start from another template
            </button>
          </aside>
        </div>
      </main>
    </div>
  );
}
