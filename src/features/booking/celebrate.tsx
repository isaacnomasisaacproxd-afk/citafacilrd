"use client";

import { useEffect } from "react";

// Partículas solo justo después de reservar, no al volver a abrir el enlace.
export function Celebrate() {
  useEffect(() => {
    try {
      if (sessionStorage.getItem("citafacil-nueva") !== window.location.pathname) return;
      sessionStorage.removeItem("citafacil-nueva");
    } catch { return; }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    for (let i = 0; i < 40; i++) {
      const dot = document.createElement("i");
      dot.setAttribute("aria-hidden", "true");
      dot.style.cssText = `position:fixed;left:50%;top:35%;width:9px;height:9px;border-radius:${i % 2 ? "50%" : "2px"};background:${["#F59E7B", "#0F3D47", "#3a8a96"][i % 3]};pointer-events:none;z-index:60`;
      document.body.append(dot);
      const angle = Math.random() * Math.PI * 2;
      const far = 90 + Math.random() * 150;
      dot.animate([{ transform: "none", opacity: 1 }, { transform: `translate(${Math.cos(angle) * far}px, ${Math.sin(angle) * far + 120}px) rotate(${far * 3}deg)`, opacity: 0 }], { duration: 900 + Math.random() * 600, easing: "cubic-bezier(.2,.7,.3,1)" }).onfinish = () => dot.remove();
    }
  }, []);
  return null;
}
