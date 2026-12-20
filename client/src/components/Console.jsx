import { useEffect, useRef, useState } from "react";
import { getSocket } from "../lib/socket";

const now = () =>
  new Date().toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

/**
 * Live socket console. Open two browser tabs, type a message in one,
 * it appears in the other instantly — a 5-second "it's actually realtime" demo.
 */
export default function Console() {
  const [lines, setLines] = useState([]);
  const [text, setText] = useState("");
  const [online, setOnline] = useState(0);
  const logRef = useRef(null);

  useEffect(() => {
    const socket = getSocket();
    const push = (tag, message) =>
      setLines((prev) => [...prev.slice(-60), { id: Math.random(), tag, message, t: now() }]);

    push("sys", "socket connecting…");

    const onConnect = () => push("sys", `connected · id=${socket.id.slice(0, 6)}`);
    const onPresence = (list) => {
      setOnline(list.length);
      push("presence", `${list.length} client${list.length === 1 ? "" : "s"} online`);
    };
    const onEcho = ({ from, msg }) => push(from, msg);

    socket.on("connect", onConnect);
    socket.on("presence:update", onPresence);
    socket.on("demo:echo", onEcho);
    if (socket.connected) onConnect();

    return () => {
      socket.off("connect", onConnect);
      socket.off("presence:update", onPresence);
      socket.off("demo:echo", onEcho);
    };
  }, []);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [lines]);

  function send(e) {
    e.preventDefault();
    const msg = text.trim();
    if (!msg) return;
    // optimistic local echo happens via the broadcast back to us
    getSocket().emit("ping:demo", msg);
    setText("");
  }

  return (
    <div className="console">
      <div className="console__bar">
        <span className="kicker">live socket</span>
        <span className="kicker" style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span className="dot" /> {online} online
        </span>
      </div>

      <div className="console__log" ref={logRef}>
        {lines.map((l) => (
          <div className="console__row" key={l.id}>
            <b>{l.tag}</b>
            <span>{l.message}</span>
            <time>{l.t}</time>
          </div>
        ))}
      </div>

      <form className="console__foot" onSubmit={send}>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="broadcast a message to every open tab…"
          style={{
            flex: 1,
            padding: "10px 12px",
            background: "var(--ink)",
            border: "1px solid var(--line)",
            borderRadius: 8,
            color: "var(--text)",
            font: "inherit",
            fontSize: 13,
            outline: "none",
          }}
        />
        <button className="btn btn--solid" style={{ padding: "10px 16px" }}>
          Send
        </button>
      </form>
    </div>
  );
}
