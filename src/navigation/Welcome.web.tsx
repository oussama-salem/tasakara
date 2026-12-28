import { useEffect, useState } from "react";
import { Image } from "react-native";
import { useAuth } from "../context/AuthContext";
const css = `
.tk{--ink:#301f31;--berry:#9f3150;min-height:100%;flex:1;overflow:auto;background:radial-gradient(ellipse at 82% 40%,#ffddca,transparent 48%),#fff8ef;color:var(--ink);font:17px Nunito_500Medium,system-ui,sans-serif}
.tk *{box-sizing:border-box}
.tk header,.tk main,.tk footer{width:min(1180px,90%);margin:auto;display:flex;align-items:center;justify-content:space-between}
.tk header{padding:25px 0;border-bottom:1px solid #71384122}
.tk strong,.tk h1{font-family:Poppins_700Bold,system-ui,sans-serif}
.tk strong{font-size:27px;letter-spacing:-1px}
.tk .brand{display:flex;gap:12px;align-items:center}
.tk button{font:16px Nunito_700Bold,system-ui;cursor:pointer;color:var(--ink);padding:13px 24px;border:1px solid #48213944;border-radius:40px;background:#fff9f494;transition:transform .18s,box-shadow .18s}
.tk button:hover{transform:translateY(-3px);box-shadow:0 10px 20px #a0424c20}
.tk button:focus-visible{outline:3px solid #117974;outline-offset:5px}
.tk main{min-height:min(695px,75vh);padding:60px 0;gap:22px}
.tk article{width:52%;position:relative;z-index:1}
.tk .date{font:14px Nunito_700Bold,system-ui;text-transform:uppercase;letter-spacing:2px;color:var(--berry);display:flex;align-items:center;gap:12px}
.tk .date:before{content:"";display:inline-block;width:24px;height:3px;background:#df755f}
.tk h1{font-size:clamp(56px,6.3vw,96px);letter-spacing:-.055em;line-height:1.08;margin:24px 0}
.tk h1 span{color:var(--berry)}
.tk p{font-size:20px;max-width:440px;color:#6f5360;line-height:1.5;margin:0 0 28px}
.tk .cta{display:flex;gap:12px;flex-wrap:wrap}
.tk .primary{background:#9f3150;color:white;border:0;box-shadow:0 5px #79233d;padding:16px 25px}
.tk small{display:block;color:#725662;margin:22px 0 0;line-height:1.5}
.tk .scene{position:relative;width:46%;aspect-ratio:1;isolation:isolate;perspective:1000px;font-size:min(1vw,13px)}
.tk .halo{position:absolute;inset:5%;border-radius:50%;background:linear-gradient(140deg,#fee6ad,#ffb5a1 70%,#ec958f);box-shadow:inset 12px 15px 34px #fff6d9aa,inset -15px -12px 45px #b13e641f}
.tk .sheet{position:absolute;left:19%;top:15%;width:64%;height:68%;background:#fff9ef;border-radius:13%;transform:rotateY(-16deg) rotateX(9deg) rotateZ(-10deg);box-shadow:-1px 2px #fff,-6px 9px #eac6b2,-11px 15px #ba6968,-16px 26px 40px #943d4c66;animation:floatpad 7s ease-in-out infinite}
.tk .strip{background:linear-gradient(170deg,#ff9474,#c74160);height:30%;border-radius:1.9em 1.9em .2em .2em;display:flex;align-items:flex-end;padding:0 0 5% 12%;color:white;font:1.5em Poppins_700Bold;letter-spacing:3px}
.tk .binder{position:absolute;width:7%;height:21%;background:linear-gradient(90deg,#9c4855,#fff4c8 40%,#fdb653,#924648);border-radius:40px;top:-8%;box-shadow:0 5px 0 #8e344d}
.tk .num{line-height:1;display:grid;place-items:center;height:70%;font:12em/1 Poppins_700Bold;letter-spacing:-.08em;color:#42253a;padding-right:5%}
.tk .clock{width:41%;aspect-ratio:1;border-radius:50%;position:absolute;right:0;bottom:4%;background:#fdf4dc;border:.95em solid #69ccba;box-shadow:inset 3px 5px 10px #b1776960,4px 7px 0 #228977,8px 14px 30px #641a3844;transform:rotateX(12deg) rotateY(-16deg)}
.tk .clock i{position:absolute;width:4%;left:48%;bottom:50%;height:36%;transform-origin:center bottom;border-radius:1em;background:#4b3246}
.tk .clock i:nth-child(1){height:25%;width:6%;left:47%}
.tk .clock i:nth-child(3){height:41%;width:1.5%;background:#cc4f56;left:49%}
.tk .clock b{position:absolute;left:44%;top:44%;width:12%;height:12%;background:#da5257;border-radius:50%}
.tk .orb{position:absolute;width:16%;aspect-ratio:1;background:radial-gradient(circle at 30% 24%,#fff7ce,#ffbd5a 39%,#de6b30 80%);border-radius:50%;box-shadow:5px 16px 26px #bd47403b;animation:bob 4s ease-in-out infinite}
.tk .lilac{left:5%;bottom:10%;background:radial-gradient(circle at 30% 25%,#faeaff,#bf9ae0 44%,#80549a 85%);animation-delay:-2s}
.tk .star{position:absolute;font-size:5em;right:4%;top:31%;color:#fffaf0;text-shadow:0 4px #d47e70}
.tk footer{border-top:1px solid #71384122;padding:25px 0;gap:14px;color:#755968;font-size:15px;flex-wrap:wrap}
.tk .download{display:inline-flex;align-items:center;justify-content:center;gap:11px;border-radius:32px;font:16px Nunito_700Bold,system-ui;text-decoration:none;color:#fff;background:#185950;box-shadow:0 4px #103f39;padding:14px 22px;transition:transform .18s,box-shadow .18s}
.tk .download:hover{transform:translateY(-2px);box-shadow:0 6px #103f39}
.tk .download:focus-visible{outline:3px solid #117974;outline-offset:6px}
.tk .getapp{display:flex;flex-wrap:wrap;align-items:center;gap:14px;margin-top:26px}
.tk .getapp span{font-size:14px;color:#715565}
@media(max-width:480px){.tk .getapp{gap:10px;margin-top:18px}.tk .getapp span{display:none}.tk .brand{gap:6px}.tk .cta{row-gap:15px}}
@keyframes floatpad{50%{transform:translateY(-3%) rotateY(-8deg) rotateX(7deg) rotateZ(-5deg)}}
@keyframes bob{50%{transform:translateY(-16%)}}
@media(max-width:850px){.tk main{flex-direction:column;padding:32px 0}.tk article{width:100%}.tk h1{font-size:clamp(48px,10vw,76px)}.tk .scene{width:min(96%,420px);font-size:min(2.1vw,10px)}.tk p{font-size:18px}.tk header{padding:18px 0}.tk strong{font-size:22px}.tk button,.tk .primary{font-size:15px;padding:13px 17px}.tk .cta{gap:10px}}
@media(prefers-reduced-motion:reduce){.tk *{animation:none!important;transition:none!important}}
`;
export function Welcome({ login }: { login: () => void }) {
  const { openLocalPlanner, authLoading } = useAuth();
  const [now, set] = useState(() => new Date());
  const [error, report] = useState("");
  useEffect(() => {
    const h = setInterval(() => set(new Date()), 1000);
    return () => clearInterval(h);
  }, []);
  return (
    <div className="tk">
      <style>{css}</style>
      <header>
        <div className="brand">
          <Image
            source={require("../../assets/logo.png")}
            style={{ width: 50, height: 50 }}
            accessibilityLabel="Taskara mascot"
          />
          <strong>Taskara</strong>
        </div>
        <button onClick={login}>Sign in ↗</button>
      </header>
      <main>
        <article>
          <div className="date">
            {now.toLocaleDateString("en-GB", {
              weekday: "long",
              day: "numeric",
              month: "long",
            })}
          </div>
          <h1>
            Make room
            <br />
            for <span>today.</span>
          </h1>
          <p>
            Plan your tasks, set a focus timer and make time for your next
            workout.
          </p>
          <div className="cta">
            <button className="primary" onClick={login}>
              Sync with my phone →
            </button>
            <button
              disabled={authLoading}
              onClick={() =>
                void openLocalPlanner().catch(() =>
                  report("Local storage is unavailable in this browser."),
                )
              }
            >
              Use on this device
            </button>
          </div>
          <small>
            {error ||
              "Sign in with the same account on Android and web to sync your planner."}
          </small>
          <div className="getapp">
            <a
              className="download"
              href="https://github.com/oussama-salem/tasakara/releases/latest/download/Taskara.apk"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4" />
              </svg>
              Download Android APK
            </a>
            <span>Android 7.0 or newer</span>
          </div>
        </article>
        <div className="scene" aria-hidden="true">
          <div className="halo" />
          <div className="orb" style={{ right: "11%", top: "2%" }} />
          <div className="sheet">
            <div className="strip">
              {now.toLocaleDateString("en-GB", { month: "long" }).toUpperCase()}
            </div>
            <div className="num">{now.getDate()}</div>
            {[19, 46, 73].map((x) => (
              <div key={x} className="binder" style={{ left: x + "%" }} />
            ))}
          </div>
          <div className="clock">
            {[
              now.getHours() * 30 + now.getMinutes() / 2,
              now.getMinutes() * 6,
              now.getSeconds() * 6,
            ].map((angle, i) => (
              <i key={i} style={{ transform: "rotate(" + angle + "deg)" }} />
            ))}
            <b />
          </div>
          <div className="orb lilac" />
          <span className="star">✦</span>
        </div>
      </main>
      <footer>
        <span>Taskara · Daily planner</span>
        <span>
          Tasks &nbsp; / &nbsp; Focus &nbsp; / &nbsp; Gym &nbsp; / &nbsp;
          Optional cycle tracking
        </span>
      </footer>
    </div>
  );
}
