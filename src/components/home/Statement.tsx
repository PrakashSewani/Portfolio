const TEXT = 'I build the real-time interfaces engineers use to configure industrial devices. After hours, I build tools for developers.';

/** One sentence, highlighted word by word as you read down. Without motion every word is marked. */
export default function Statement() {
  const words = TEXT.split(' ');
  return (
    <section className="statement" aria-label="About">
      <p className="mark-text">
        {words.map((word, i) => (
          <span key={i}>
            <span className="w">{word}</span>
            {i < words.length - 1 ? ' ' : ''}
          </span>
        ))}
      </p>
    </section>
  );
}
