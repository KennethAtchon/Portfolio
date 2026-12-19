import { ImageResponse } from "next/og"
import { person } from "@/data/profile"

export const alt = "Kenneth Atchon, software engineer at Amazon. Built brick by brick: a journey from Chicago to the Space Needle."
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

const ink = "#15191d"
const stud = (bg: string) => ({ width: 46, height: 16, background: bg, border: `5px solid ${ink}`, borderBottom: "none", borderRadius: "10px 10px 0 0" })

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#ffcd03", padding: "54px 64px", color: ink }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 30, fontWeight: 700 }}>
          <div style={{ display: "flex", width: 22, height: 22, borderRadius: 99, background: "#00852b", border: `4px solid ${ink}` }} />
          {person.name} · Software Engineer at Amazon
        </div>
        <div style={{ display: "flex", flexDirection: "column", marginTop: 46, fontSize: 132, fontWeight: 800, lineHeight: 1, letterSpacing: -6 }}>
          <div style={{ display: "flex", alignItems: "flex-end", gap: 28 }}>
            <span>Built</span>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
              <div style={{ display: "flex", gap: 70 }}>
                <div style={stud("#d01012")} />
                <div style={stud("#d01012")} />
              </div>
              <div style={{ display: "flex", background: "#d01012", color: "#fff", border: `5px solid ${ink}`, borderRadius: 18, padding: "0 22px 10px", boxShadow: `0 10px 0 ${ink}` }}>brick</div>
            </div>
          </div>
          <span style={{ marginTop: 18 }}>by brick.</span>
        </div>
        <div style={{ display: "flex", marginTop: "auto", alignItems: "center", gap: 16, fontSize: 26, fontWeight: 600 }}>
          {["Chicago", "Lane Tech", "Crown Point", "Purdue Northwest", "Seattle"].map((p, i) => (
            <div key={p} style={{ display: "flex", alignItems: "center", gap: 16 }}>
              {i > 0 && <span>→</span>}
              <span style={{ background: "#fff", border: `4px solid ${ink}`, borderRadius: 12, padding: "6px 14px" }}>{p}</span>
            </div>
          ))}
        </div>
      </div>
    ),
    size,
  )
}
