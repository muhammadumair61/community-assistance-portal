import Link from "next/link";

export default function Home() {
  return (
    <>
      <header>
        <div className="container nav">
          <div className="brand">Community Assistance Portal</div>

          <nav className="navlinks">
            <a href="#how">How it works</a>

            <Link className="button" href="/request">
              Request help
            </Link>
          </nav>
        </div>
      </header>

      <main>
        <section className="container hero">
          <h1>Connecting neighbors with essential support</h1>

          <p>
            Use our secure request form to tell us what you or your household
            needs. Each request is reviewed privately.
          </p>

          <Link className="button" href="/request">
            Request assistance
          </Link>

          <p
            style={{
              marginTop: 18,
              maxWidth: 600,
              marginLeft: "auto",
              marginRight: "auto",
              textAlign: "center",
              color: "#64748b",
              fontSize: 14,
              lineHeight: 1.6,
            }}
          >
            🔒 <strong>Your privacy matters.</strong> All information you
            provide is kept confidential and is only accessible to authorized
            program administrators for the purpose of reviewing your request.
          </p>
        </section>

        <section id="how" className="container grid">
          <div className="card">
            <h3>1. Submit</h3>
            <p>
              Share your contact details, address, and the items you need.
            </p>
          </div>

          <div className="card">
            <h3>2. Review</h3>
            <p>
              Your information is privately reviewed by the program
              administrator.
            </p>
          </div>

          <div className="card">
            <h3>3. Follow-up</h3>
            <p>
              You may be contacted to confirm availability or request details.
            </p>
          </div>
        </section>
      </main>

      <footer>
        Community Assistance Portal · Please do not submit Social Security or
        banking information.
      </footer>
    </>
  );
}