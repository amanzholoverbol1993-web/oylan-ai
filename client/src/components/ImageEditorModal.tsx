import React, { useEffect, useRef, useState } from "react";
import { api } from "../api";
import { CloseIcon, RotateIcon, TrashIcon, CheckCircleIcon } from "./icons/Icons";

interface ImageEditorModalProps {
  file: File;
  onClose: () => void;
  onConfirm: (payload: { imageMime: string; imageDataUrl: string; selectedText: string }) => void;
}

/**
 * Section 13: Суретті толық өңдеу және растау терезесі
 * Алдын ала көру, бұру (90°), қию (crop %), сапасын тексеру (жарықтық/анықтық),
 * мәтін мен бірнеше тапсырманы тану (OCR), түзету және расталған шарт бойынша жіберу!
 */
export const ImageEditorModal: React.FC<ImageEditorModalProps> = ({ file, onClose, onConfirm }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [imgObj, setImgObj] = useState<HTMLImageElement | null>(null);
  const [rotation, setRotation] = useState(0);
  const [cropMargin, setCropMargin] = useState(0); // 0..25%
  const [qualityWarning, setQualityWarning] = useState<string>("");
  const [previewUrl, setPreviewUrl] = useState("");
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrError, setOcrError] = useState("");
  const [ocrDone, setOcrDone] = useState(false);
  const [editedText, setEditedText] = useState("");
  const [tasks, setTasks] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      setOcrError("");
      setImgObj(img);
    };
    img.onerror = () => {
      if (cancelled) return;
      setOcrError("Сурет ашылмады. Басқа JPG/PNG/WEBP файлын таңдап көр.");
    };
    img.src = url;
    return () => {
      cancelled = true;
      URL.revokeObjectURL(url);
    };
  }, [file]);

  useEffect(() => {
    if (!imgObj || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const sw = imgObj.naturalWidth;
    const sh = imgObj.naturalHeight;
    const m = cropMargin / 100;
    const cx = Math.round(sw * m);
    const cy = Math.round(sh * m);
    const cw = Math.max(40, Math.round(sw * (1 - 2 * m)));
    const ch = Math.max(40, Math.round(sh * (1 - 2 * m)));

    const maxSide = 1280;
    const scale = Math.min(1, maxSide / Math.max(cw, ch));
    const drawW = Math.round(cw * scale);
    const drawH = Math.round(ch * scale);

    const rot90 = rotation % 180 !== 0;
    canvas.width = rot90 ? drawH : drawW;
    canvas.height = rot90 ? drawW : drawH;

    ctx.save();
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.drawImage(imgObj, cx, cy, cw, ch, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();

    // Клиенттік сапа тексерісі: жарықтық және өлшем
    const warnings: string[] = [];
    if (cw < 240 || ch < 160) warnings.push("Сурет тым кішкентай — жақынырақ түсірсең, мәтін анығырақ оқылады.");
    try {
      const sample = ctx.getImageData(0, 0, Math.min(200, canvas.width), Math.min(200, canvas.height)).data;
      let sum = 0;
      for (let i = 0; i < sample.length; i += 16) {
        sum += 0.299 * sample[i] + 0.587 * sample[i + 1] + 0.114 * sample[i + 2];
      }
      const avgLum = sum / (sample.length / 16);
      if (avgLum < 55) warnings.push("Сурет тым қараңғы сияқты — жарық жерде қайта түсірген дұрыс.");
    } catch {
      // ignore taint
    }
    setQualityWarning(warnings.join(" "));
    setPreviewUrl(canvas.toDataURL("image/jpeg", 0.82));
  }, [imgObj, rotation, cropMargin]);

  const handleRecognize = async () => {
    if (!previewUrl) return;
    setOcrLoading(true);
    setOcrError("");
    try {
      const res = await api.ocrPhoto("image/jpeg", previewUrl);
      if (!res.readable) {
        setOcrError(
          `Сурет анық оқылмады (${res.issue || "бұлыңғыр немесе қараңғы"}). Қайта түсіріп көр немесе мәтінді төменге өзің жаз.`
        );
      }
      setEditedText(res.extractedText || "");
      setTasks(res.detectedTasks || []);
      setOcrDone(true);
    } catch (err) {
      setOcrError(err instanceof Error ? err.message : "Суретті тану мүмкін болмады.");
    } finally {
      setOcrLoading(false);
    }
  };

  const handleSend = () => {
    if (!previewUrl) return;
    onConfirm({
      imageMime: "image/jpeg",
      imageDataUrl: previewUrl,
      selectedText: editedText.trim() || "Осы суреттегі тапсырманы қадамдап түсіндірші",
    });
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Суретті дайындау">
      <div className="modal-sheet modal-wide">
        <div className="modal-header">
          <h3>Суреттегі тапсырманы дайындау</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Жабу">
            <CloseIcon size={20} />
          </button>
        </div>

        <div className="img-editor-body">
          <div className="img-preview-box">
            <canvas ref={canvasRef} className="img-canvas" />
          </div>

          <div className="img-tools-row">
            <button type="button" className="btn-ghost" onClick={() => setRotation((r) => (r + 90) % 360)}>
              <RotateIcon size={16} /> Бұру 90°
            </button>
            <label className="crop-slider">
              <span>Қию: {cropMargin}%</span>
              <input
                type="range"
                min={0}
                max={22}
                value={cropMargin}
                onChange={(e) => setCropMargin(Number(e.target.value))}
              />
            </label>
            <button type="button" className="btn-ghost danger-text" onClick={onClose}>
              <TrashIcon size={16} /> Алып тастау
            </button>
          </div>

          {qualityWarning && <div className="notice-soft">{qualityWarning}</div>}
          {ocrError && <div className="notice-soft warn">{ocrError}</div>}

          <div className="ocr-actions">
            <button type="button" className="btn-secondary" onClick={handleRecognize} disabled={ocrLoading || !previewUrl}>
              {ocrLoading ? "Мәтін оқылып жатыр…" : "Мәтін мен формулаларды тану"}
            </button>
          </div>

          {tasks.length > 1 && (
            <div className="detected-tasks">
              <p className="field-label">Бірнеше тапсырма табылды — қайсысын талдаймыз?</p>
              <div className="task-chip-list">
                {tasks.map((t, i) => {
                  const trimmed = t.trim();
                  const alreadyLabeled = /^(?:\d+[.)]|[a-zа-яә]\))\s*/i.test(trimmed);
                  const isSubPart = /^[a-zа-яә]\)\s*/i.test(trimmed);
                  const stem = tasks[0]?.trim() || "";
                  const label = alreadyLabeled ? trimmed : `${i + 1}. ${trimmed}`;
                  const valueToUse = isSubPart && i > 0 && stem && !trimmed.includes(stem.slice(0, 20))
                    ? `${stem}\n${trimmed}`
                    : trimmed;
                  return (
                    <button
                      key={i}
                      type="button"
                      className={`task-chip ${editedText === valueToUse ? "active" : ""}`}
                      onClick={() => setEditedText(valueToUse)}
                    >
                      {label.slice(0, 74)}{label.length > 74 ? "…" : ""}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <label className="field-stack">
            <span className="field-label">
              {ocrDone ? "Танылған шартты тексер, қате болса түзет:" : "Қажет болса тапсырма шартын қысқаша жазып қос:"}
            </span>
            <textarea
              rows={3}
              value={editedText}
              onChange={(e) => setEditedText(e.target.value)}
              placeholder="Мысалы: Кернеу 20 В, кедергі 10 Ом. Ток күшін тап."
            />
          </label>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn-ghost" onClick={onClose}>Бас тарту</button>
          <button type="button" className="btn-primary" onClick={handleSend} disabled={!previewUrl}>
            <CheckCircleIcon size={18} /> Растап түсіндіруге жіберу
          </button>
        </div>
      </div>
    </div>
  );
};
