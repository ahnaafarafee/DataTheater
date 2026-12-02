"use client";

import { useState } from "react";
import { MAX_BYTES, MAX_RECORDS } from "@/lib/datatheater/import/limits";
import FileButton from "./FileButton";

export default function DropZone({ onFile }: { onFile: (file: File) => void }) {
  const [over, setOver] = useState(false);
  return (
    <div
      className={`dropzone${over ? " is-over" : ""}`}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const file = e.dataTransfer.files[0];
        if (file) onFile(file);
      }}
    >
      <p className="dropzone__lead">Drop a .csv or .xlsx file here, or</p>
      <FileButton onFile={onFile} label="Choose a file" primary />
      <p className="muted">
        The file is read inside this browser tab and is never uploaded. Reloading the page clears it. Files up to{" "}
        {MAX_BYTES / (1024 * 1024)} MB and {MAX_RECORDS.toLocaleString("en-US")} data rows per table (product defaults).
      </p>
    </div>
  );
}
