import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CardDoc, ImageLayer, Layer, PanelKey, TextLayer } from "./types";
import { PANEL_H, PANEL_W } from "./types";
import Home from "./components/Home";
import Gallery from "./components/Gallery";
import CardStage from "./components/CardStage";
import Inspector from "./components/Inspector";
import ExportView from "./components/ExportView";
import { runChecks } from "./lib/checks";
import { exportPdf, exportPng } from "./lib/export";
import { dragPatch, resetCropPatch } from "./lib/photoActions";
import { TEMPLATES } from "./data/templates";
import { applyCrop, readImageFile, useAssets, useDocHistory } from "./state";

type View = "home" | "templates" | "editor" | "export";

const TABS: { key: PanelKey; label: string; hint: string }[] = [
  { key: "front", label: "Front", hint: "The side you hand over" },
  { key: "back", label: "Back", hint: "The reverse side" },
];

export default function App() {
  const { doc, update, undo, redo, reset, canUndo, canRedo, version } =
    useDocHistory(null);

  const [view, setView] = useState<View>("home");
  const [panel, setPanel] = useState<PanelKey>("front");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [cropZoom, setCropZoom] = useState(1);
  const [toast, setToast] = useState<string | null>(null);
  const [scale, setScale] = useState(2.7);
  const [busy, setBusy] = useState<string | null>(null);
  const [lastExport, setLastExport] = useState<{
    kind: "pdf" | "png";
    at: number;
  } | null>(null);

  const assets = useAssets(doc);
  const issues = useMemo(() => (doc ? runChecks(doc) : []), [doc, version]);
  const blockingIssues = issues.filter((issue) => issue.level === "error");

  useEffect(() => {
    const calculateScale = () => {
      const windowWidth = window.innerWidth;
      const isNarrow = windowWidth < 980;

      const availableWidth = isNarrow ? windowWidth - 44 : windowWidth - 372 - 70;
      const scaleByWidth = availableWidth / PANEL_W;
      const scaleByHeight =
        (window.innerHeight - (isNarrow ? 150 : 210)) / PANEL_H;
      const maximumScale = isNarrow ? 2.6 : 2.9;

      setScale(
        Math.max(
          1.1,
          Math.min(maximumScale, scaleByWidth, isNarrow ? maximumScale : scaleByHeight)
        )
      );
    };

    calculateScale();
    window.addEventListener("resize", calculateScale);

    return () => window.removeEventListener("resize", calculateScale);
  }, []);

  useEffect(() => {
    if (!toast) {
      return;
    }

    const timer = setTimeout(() => setToast(null), 3400);
    return () => clearTimeout(timer);
  }, [toast]);

  const selected: Layer | null = useMemo(() => {
    if (!doc || !selectedId) {
      return null;
    }

    return doc.panels[panel].find((layer) => layer.id === selectedId) ?? null;
  }, [doc, panel, selectedId]);

  const onLayer = useCallback(
    (id: string, patch: Record<string, unknown>) => {
      update(
        (currentDoc) => ({
          ...currentDoc,
          panels: {
            ...currentDoc.panels,
            [panel]: currentDoc.panels[panel].map((layer) =>
              layer.id === id ? ({ ...layer, ...patch } as Layer) : layer
            ),
          },
        }),
        true
      );
    },
    [panel, update]
  );

  // Text and shapes move themselves; a photo moves its crop instead.
  const onMove = useCallback(
    (id: string, x: number, y: number) => {
      update((currentDoc) => {
        const layer = currentDoc.panels[panel].find((item) => item.id === id);

        if (!layer) {
          return currentDoc;
        }

        const nextLayer = { ...layer, ...dragPatch(layer, x, y) } as Layer;

        return {
          ...currentDoc,
          panels: {
            ...currentDoc.panels,
            [panel]: currentDoc.panels[panel].map((item) =>
              item.id === id ? nextLayer : item
            ),
          },
        };
      });
    },
    [panel, update]
  );

  const onDelete = useCallback(
    (id: string) => {
      update((currentDoc) => ({
        ...currentDoc,
        panels: {
          ...currentDoc.panels,
          [panel]: currentDoc.panels[panel].filter((layer) => layer.id !== id),
        },
      }));

      setSelectedId(null);
    },
    [panel, update]
  );

  const applyPhoto = useCallback(
    async (file: File, layerId: string | null) => {
      if (!layerId) {
        setToast("Select a photo frame on the card first.");
        return;
      }

      try {
        setBusy("Processing photo…");

        const { src, w, h } = await readImageFile(file);

        onLayer(layerId, { src, naturalW: w, naturalH: h, crop: undefined });
        setCropZoom(1);
        setToast("Photo added. Drag it on the card to adjust the crop.");
      } catch (error) {
        setToast((error as Error).message);
      } finally {
        setBusy(null);
      }
    },
    [onLayer]
  );

  const onUpload = useCallback(
    (file: File) => {
      const target =
        selected && selected.type === "image" ? selected.id : null;
      return applyPhoto(file, target);
    },
    [applyPhoto, selected]
  );

  // Clicking an empty photo frame on the canvas opens the picker directly.
  const pendingPhotoLayer = useRef<string | null>(null);
  const photoInput = useRef<HTMLInputElement>(null);

  const openPhotoPicker = useCallback((layerId: string) => {
    pendingPhotoLayer.current = layerId;
    setSelectedId(layerId);
    photoInput.current?.click();
  }, []);

  const onInsertGreeting = useCallback(
    (text: string) => {
      update((currentDoc) => {
        const layers = currentDoc.panels[panel];

        const target =
          (layers.find(
            (layer) => layer.id === selectedId && layer.type === "text"
          ) as TextLayer | undefined) ??
          (layers.find((layer) => layer.type === "text") as TextLayer | undefined);

        if (!target) {
          return currentDoc;
        }

        return {
          ...currentDoc,
          panels: {
            ...currentDoc.panels,
            [panel]: layers.map((layer) =>
              layer.id === target.id ? { ...layer, text } : layer
            ),
          },
        };
      });

      setToast("Message inserted.");
    },
    [panel, selectedId, update]
  );

  const onZoomCrop = useCallback(
    (zoom: number) => {
      setCropZoom(zoom);

      if (!selected || selected.type !== "image") {
        return;
      }

      const next = applyCrop(selected as ImageLayer, assets.images, zoom);
      onLayer(selected.id, { crop: next.crop });
    },
    [assets.images, onLayer, selected]
  );

  const onCropChange = useCallback(
    (id: string, crop: { x: number; y: number; w: number; h: number }) => {
      onLayer(id, { crop });
    },
    [onLayer]
  );

  const onResetCrop = useCallback(() => {
    if (!selected || selected.type !== "image") {
      return;
    }

    setCropZoom(1);
    onLayer(selected.id, resetCropPatch(selected as ImageLayer));
  }, [onLayer, selected]);

  const openTemplate = (template: CardDoc) => {
    reset(template);
    setPanel("front");
    setSelectedId(null);
    setView("editor");
  };

  const goToTemplates = () => {
    setView("templates");
    setSelectedId(null);
  };

  const handleExportPdf = useCallback(async () => {
    if (!doc) {
      return;
    }

    setBusy("Building your PDF…");

    try {
      await exportPdf(doc, assets);
      setLastExport({ kind: "pdf", at: Date.now() });
      setToast(
        blockingIssues.length
          ? `PDF exported, but ${blockingIssues.length} issue(s) still need attention.`
          : "PDF exported: A5 folded card with 3 mm bleed, trim marks and a fold mark."
      );
    } catch (error) {
      setToast("Export failed: " + (error as Error).message);
    } finally {
      setBusy(null);
    }
  }, [assets, blockingIssues.length, doc]);

  const handleExportPng = useCallback(async () => {
    if (!doc) {
      return;
    }

    setBusy("Rendering image…");

    try {
      await exportPng(doc, panel, assets);
      setLastExport({ kind: "png", at: Date.now() });
      setToast("PNG exported at 300 DPI.");
    } catch (error) {
      setToast("Export failed: " + (error as Error).message);
    } finally {
      setBusy(null);
    }
  }, [assets, doc, panel]);

  /*
   * The template page does not require an active document.
   * This branch must stay before the home / !doc fallback.
   */
  if (view === "templates") {
    return (
      <Gallery assets={assets} onPick={openTemplate} onHome={() => setView("home")} />
    );
  }

  if (view === "home" || !doc) {
    return <Home templateCount={TEMPLATES.length} onStart={goToTemplates} />;
  }

  if (view === "export") {
    return (
      <ExportView
        doc={doc}
        assets={assets}
        issues={issues}
        lastExport={lastExport}
        onEdit={() => setView("editor")}
        onPickIssue={(issue) => {
          setPanel(issue.panel);
          setSelectedId(issue.layerId ?? null);
          setView("editor");
        }}
        onRestart={goToTemplates}
        onExportPdf={handleExportPdf}
        onExportPng={handleExportPng}
      />
    );
  }

  return (
    <div className="app">
      <header className="topbar">
        <button className="btn ghost" type="button" onClick={goToTemplates}>
          ← Templates
        </button>

        <div className="doc-name">
          <strong>{doc.templateName}</strong>
          <span>A5 card · 148.5 × 210 mm · printed double-sided</span>
        </div>

        <div className="spacer" />

        <button
          className="icon-btn"
          type="button"
          onClick={undo}
          disabled={!canUndo}
          title="Undo"
        >
          ↶
        </button>

        <button
          className="icon-btn"
          type="button"
          onClick={redo}
          disabled={!canRedo}
          title="Redo"
        >
          ↷
        </button>

        <button
          className="btn primary"
          type="button"
          onClick={() => setView("export")}
        >
          Preview &amp; export
        </button>
      </header>

      <main className="workspace">
        <div className="canvas-col">
          <div className="tabs" aria-label="Card panels">
            {TABS.map((tab) => (
              <button
                key={tab.key}
                className={panel === tab.key ? "tab active" : "tab"}
                type="button"
                onClick={() => {
                  setPanel(tab.key);
                  setSelectedId(null);
                }}
                title={tab.hint}
              >
                {tab.label}
              </button>
            ))}

            <span className="tabs-hint">
              Drag text to move it · drag a photo to reframe it
            </span>
          </div>

          <CardStage
            doc={doc}
            panel={panel}
            assets={assets}
            pxPerMm={scale}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onMove={onMove}
            onRequestPhoto={openPhotoPicker}
            onCropChange={onCropChange}
          />

          <p className="canvas-note">
            Blue dashed line: safe area, 8 mm from the trim · thin red line: trim
          </p>
        </div>

        <Inspector
          doc={doc}
          panel={panel}
          selected={selected}
          issues={issues}
          cropZoom={cropZoom}
          onLayer={onLayer}
          onDelete={onDelete}
          onUpload={onUpload}
          onPickIssue={(issue) => {
            setPanel(issue.panel);
            setSelectedId(issue.layerId ?? null);
          }}
          onInsertGreeting={onInsertGreeting}
          onZoomCrop={onZoomCrop}
          onResetCrop={onResetCrop}
        />
      </main>

      <input
        ref={photoInput}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          const layerId = pendingPhotoLayer.current;
          event.target.value = "";
          pendingPhotoLayer.current = null;
          if (file) {
            applyPhoto(file, layerId);
          }
        }}
      />

      {busy && <div className="busy">{busy}</div>}

      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
