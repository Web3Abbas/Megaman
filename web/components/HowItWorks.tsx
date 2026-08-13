const STEPS = [
  {
    title: 'Connect wallet',
    body: 'Connect any wallet on Robinhood Chain. You need to hold the token — any amount above dust works.',
  },
  {
    title: 'Pick the new look',
    body: 'Choose a new name, a new ticker, and upload a new image. Your image is pinned to IPFS.',
  },
  {
    title: 'Burn 0.1%',
    body: 'One transaction burns 0.1% of YOUR balance (balance ÷ 1000) — that is the price of the change. Burned tokens are gone forever.',
  },
  {
    title: 'Instant change',
    body: 'The token’s on-chain name, ticker, and image update immediately. Then a global 120-second cooldown starts before anyone can change it again.',
  },
];

export function HowItWorks() {
  return (
    <section id="how-it-works">
      <h2>How it works</h2>
      <div className="steps">
        {STEPS.map((step, i) => (
          <div className="step" key={step.title}>
            <div className="num">{i + 1}</div>
            <h3>{step.title}</h3>
            <p>{step.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
