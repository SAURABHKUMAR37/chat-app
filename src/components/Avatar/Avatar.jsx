import React, { useState } from "react";
import "./Avatar.css";

const COLORS = [
  ["#CECBF6", "#3C3489"],
  ["#9FE1CB", "#085041"],
  ["#F5C4B3", "#712B13"],
  ["#F4C0D1", "#72243E"],
  ["#B5D4F4", "#0C447C"],
  ["#FAC775", "#633806"],
];

const Avatar = ({ src, name = "", size = 36, online = false }) => {
  const [failed, setFailed] = useState(false);

  const initials =
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join("") || "?";

  const colorIndex =
    [...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % COLORS.length;
  const [bg, fg] = COLORS[colorIndex];

  return (
    <div className="avatar" style={{ width: size, height: size }}>
      {src && !failed ? (
        <img src={src} alt="" onError={() => setFailed(true)} />
      ) : (
        <div
          className="avatar-fallback"
          style={{ background: bg, color: fg, fontSize: size * 0.36 }}
        >
          {initials}
        </div>
      )}
      {online && <span className="avatar-online" />}
    </div>
  );
};

export default Avatar;