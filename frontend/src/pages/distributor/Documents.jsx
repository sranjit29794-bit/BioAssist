import { useEffect, useState } from "react";
import { useSearch } from "@tanstack/react-router";
import { FileText, ScanLine } from "lucide-react";
import { Card } from "@/components/kit/Card";
import ErrorState from "@/components/kit/ErrorState";
import Skeleton from "@/components/kit/Skeleton";
import toast from "@/components/kit/toast";
import PageHeader from "@/components/layout/PageHeader";
import AnalysisPanel from "@/components/distributor/documents/AnalysisPanel";
import HistoryTable from "@/components/distributor/documents/HistoryTable";
import ResultCard from "@/components/distributor/documents/ResultCard";
import UploadCard from "@/components/distributor/documents/UploadCard";
import { analyzeDocument, listDocuments } from "@/api/documents";
import { unwrapError } from "@/api/client";
import { DOCUMENT_TYPES } from "@/lib/documentTypes";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export default function Documents() {
  const { type: preselectedType } = useSearch({ from: "/_authed/app/documents" });
  const initialType = DOCUMENT_TYPES.includes(preselectedType) ? preselectedType : "GST Certificate";

  const [history, setHistory] = useState([]);
  const [file, setFile] = useState(null);
  const [docType, setDocType] = useState(initialType);
  const [stage, setStage] = useState("idle");
  const [progress, setProgress] = useState(0);
  const [activeStep, setActiveStep] = useState(0);
  const [result, setResult] = useState(null);
  const [historyError, setHistoryError] = useState(null);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyKey, setHistoryKey] = useState(0);

  useEffect(() => {
    if (preselectedType && DOCUMENT_TYPES.includes(preselectedType)) {
      setDocType(preselectedType);
    }
  }, [preselectedType]);

  useEffect(() => {
    let active = true;
    setHistoryError(null);
    setHistoryLoading(true);
    listDocuments()
      .then((response) => {
        if (active) setHistory(response.items);
      })
      .catch((error) => {
        if (active) setHistoryError(error);
      })
      .finally(() => {
        if (active) setHistoryLoading(false);
      });
    return () => {
      active = false;
    };
  }, [historyKey]);

  const analyse = async () => {
    if (!file) return;
    setStage("uploading");
    setProgress(0);
    setActiveStep(0);
    setResult(null);

    const analysis = analyzeDocument({ file, doc_type: docType, onProgress: setProgress })
      .then((document) => ({ document }))
      .catch((error) => ({ error }));

    await sleep(950);
    setStage("analysing");

    for (let step = 1; step <= 3; step += 1) {
      setActiveStep(step);
      await sleep(680);
    }

    const outcome = await analysis;
    if (outcome.error) {
      toast.error("Analysis failed", unwrapError(outcome.error));
      setStage("idle");
      setProgress(0);
      setActiveStep(0);
      return;
    }

    setActiveStep(4);
    setResult(outcome.document);
    setStage("done");
    setHistory((prev) => [outcome.document, ...prev]);
  };

  const reset = () => {
    setStage("idle");
    setFile(null);
    setResult(null);
    setProgress(0);
    setActiveStep(0);
  };

  return (
    <>
      <PageHeader
        eyebrow="Compliance"
        title="Documents"
        icon={FileText}
        description="Upload a compliance document and BioAssist reads it, extracts the fields Biorad Medisys needs, and tells you what is missing before the compliance team sees it."
      />

      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <UploadCard
            file={file}
            onFile={setFile}
            docType={docType}
            onDocType={setDocType}
            onAnalyse={analyse}
            stage={stage}
            progress={progress}
          />
        </Card>

        <Card className="lg:col-span-7">
          {stage === "idle" && (
            <div className="p-6">
              <div className="flex items-center gap-2">
                <ScanLine className="size-4 text-brand" aria-hidden="true" />
                <h2 className="font-heading text-[14px] font-semibold text-ink">How analysis works</h2>
              </div>
              <p className="mt-1 text-[12px] leading-relaxed text-ink/50">
                Nothing leaves the compliance workflow. Every upload is checked against the field list for its
                document type before it reaches a reviewer.
              </p>
              <ol className="mt-4 space-y-3">
                {[
                  { title: "Upload", text: "PDF, JPG or PNG up to 10 MB." },
                  { title: "Read text (OCR)", text: "Handwriting and low-light scans are the usual failure point." },
                  { title: "Extract fields", text: "GSTIN, legal name, addresses, licence numbers and dates." },
                  { title: "Validate", text: "Anything missing is flagged before a reviewer picks it up." },
                ].map((item, index) => (
                  <li key={item.title} className="flex gap-3">
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full border border-slate-200 font-mono text-[10px] text-ink/40">
                      {index + 1}
                    </span>
                    <div>
                      <p className="text-[12.5px] font-medium text-ink/80">{item.title}</p>
                      <p className="text-[11.5px] leading-relaxed text-ink/45">{item.text}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {(stage === "uploading" || stage === "analysing") && (
            <AnalysisPanel stage={stage} progress={progress} activeStep={activeStep} file={file} />
          )}

          {stage === "done" && result && <ResultCard result={result} onReset={reset} />}
        </Card>
      </div>

      <Card className="mt-4">
        <div className="flex items-center justify-between gap-3 px-5 pb-3 pt-5">
          <div>
            <h2 className="font-heading text-[15px] font-semibold tracking-tight text-ink">Upload history</h2>
            <p className="mt-0.5 text-[12px] text-ink/45">Every document reviewed for this account.</p>
          </div>
        </div>
        <div className="border-t border-slate-100">
          {historyError ? (
            <div className="p-4">
              <ErrorState
                compact
                message={unwrapError(historyError)}
                onRetry={() => setHistoryKey((key) => key + 1)}
              />
            </div>
          ) : historyLoading ? (
            <div className="space-y-2 p-4" aria-hidden="true">
              {[0, 1, 2].map((row) => (
                <Skeleton key={row} className="h-9 w-full" />
              ))}
            </div>
          ) : (
            <HistoryTable documents={history} />
          )}
        </div>
      </Card>
    </>
  );
}