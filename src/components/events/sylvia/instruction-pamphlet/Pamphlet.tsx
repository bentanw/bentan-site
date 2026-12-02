import type { LetterPhoto, Pamphlet as PamphletData, PamphletItem, PamphletSide } from "@/lib/types";
import styles from "./pamphlet.module.css";

function Mark({ kind }: { kind: "like" | "dislike" }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.mark}>
      {kind === "like" ? (
        <path
          fill="currentColor"
          d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
        />
      ) : (
        <path
          d="M5 5.5c4 3.6 9 8.8 14 13.5M18.5 4.8C14 9 9.5 14 5.2 19.4"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

/** A small photo taped under a line, tilted a little one way or the other. */
function Snapshot({ photo, tilt }: { photo: LetterPhoto; tilt: number }) {
  return (
    <figure className={styles.snapshot} style={{ rotate: `${tilt}deg` }}>
      <img
        src={photo.src}
        alt={photo.alt}
        width={768}
        height={1024}
        loading="lazy"
        decoding="async"
        style={{ aspectRatio: photo.aspect, objectPosition: photo.position }}
      />
    </figure>
  );
}

function List({ label, kind, items }: { label: string; kind: "like" | "dislike"; items: PamphletItem[] }) {
  if (!items.length) return null;
  return (
    <div className={kind === "like" ? styles.likes : styles.dislikes}>
      <h3 className={styles.label}>{label}</h3>
      <ul className={styles.list}>
        {items.map((item, i) => (
          <li key={item.text} className={styles.item}>
            <Mark kind={kind} />
            <div className={styles.itemBody}>
              <span>{item.text}</span>
              {item.photo && <Snapshot photo={item.photo} tilt={i % 2 ? 3 : -3} />}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Side({ side, index }: { side: PamphletSide; index: number }) {
  const id = `pamphlet-side-${index}`;
  return (
    <section className={styles.side} aria-labelledby={id}>
      <h2 id={id} className={styles.name}>
        {side.name}
      </h2>
      <List label="Likes" kind="like" items={side.likes} />
      <List label="Dislikes" kind="dislike" items={side.dislikes} />
    </section>
  );
}

/** A folded leaflet: one person per side, on the same page (stacked on phones). */
export function Pamphlet({ pamphlet }: { pamphlet: PamphletData }) {
  return (
    <main className={styles.page}>
      <h1 className={styles.title}>{pamphlet.title}</h1>
      <div className={styles.sheet}>
        {pamphlet.sides.map((side, i) => (
          <Side key={side.name} side={side} index={i} />
        ))}
      </div>
    </main>
  );
}
