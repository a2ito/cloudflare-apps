import { splitUrls } from "@/lib/linkify";

/** 文字のまま出し、URL だけをリンクにする（HTML としては解釈しない） */
export function LinkedText({ text }: { text: string }) {
  return (
    <>
      {splitUrls(text).map((part, i) =>
        part.type === "url" ? (
          <a
            key={i}
            href={part.url}
            target="_blank"
            rel="noreferrer noopener"
            className="break-all text-teal-700 underline dark:text-teal-400"
          >
            {part.url}
          </a>
        ) : (
          <span key={i}>{part.text}</span>
        ),
      )}
    </>
  );
}
