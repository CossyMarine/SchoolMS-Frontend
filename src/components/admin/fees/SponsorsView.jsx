// src/components/admin/fees/SponsorsView.jsx
import { printHTML, sponsorInvoiceHTML } from "../../../utils/printDoc";
import { card, btn, btnO, kes, Stat } from "./shared";

export default function SponsorsView({ sponsors, school, open }) {
  const pledged = sponsors.reduce((a, z) => a + z.pledged, 0);
  const received = sponsors.reduce((a, z) => a + z.received, 0);
  const sponsored = sponsors.reduce((a, z) => a + z.students.length, 0);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <Stat label="Sponsors" value={sponsors.length} />
        <Stat label="Sponsored students" value={sponsored} />
        <Stat label="Pledged" value={kes(pledged)} />
        <Stat label="Received" value={kes(received)} />
        <Stat label="Outstanding" value={kes(pledged - received)} red />
      </div>

      <div className="flex justify-end print:hidden">
        <button onClick={() => open({ type: "sponsorForm" })} className={btnO}><i className="fa-solid fa-handshake mr-1" />Add sponsor</button>
      </div>

      <div className={`${card} overflow-x-auto`}>
        <table className="w-full text-left text-xs whitespace-nowrap">
          <thead className="bg-slate-50 text-slate-500 uppercase">
            <tr>
              <th className="px-4 py-3">Sponsor</th><th className="px-4 py-3">Contact</th><th className="px-4 py-3">Students</th>
              <th className="px-4 py-3">Pledged</th><th className="px-4 py-3">Received</th><th className="px-4 py-3">Outstanding</th>
              <th className="px-4 py-3 text-right print:hidden">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {sponsors.length === 0 && <tr><td colSpan={7} className="p-6 text-center text-slate-400">No sponsors yet</td></tr>}
            {sponsors.map((z) => (
              <tr key={z.id} className="hover:bg-slate-50">
                <td className="px-4 py-2 font-semibold">{z.name}</td>
                <td className="px-4 py-2">
                  {z.contact || "—"}
                  <span className="block text-[10px] text-slate-400">{[z.phone, z.email].filter(Boolean).join(" · ")}</span>
                </td>
                <td className="px-4 py-2">{z.students.length}</td>
                <td className="px-4 py-2">{kes(z.pledged)}</td>
                <td className="px-4 py-2 text-emerald-600 font-semibold">{kes(z.received)}</td>
                <td className={`px-4 py-2 font-semibold ${z.outstanding > 0 ? "text-red-600" : "text-emerald-600"}`}>{z.outstanding > 0 ? kes(z.outstanding) : "Settled"}</td>
                <td className="px-4 py-2 text-right print:hidden">
                  <button onClick={() => open({ type: "sponsorStudents", sponsorId: z.id })} className="text-slate-600 hover:underline mr-3">Students</button>
                  <button onClick={() => open({ type: "sponsorPay", sponsorId: z.id })} className="text-orange-600 font-semibold hover:underline mr-3">Record payment</button>
                  <button onClick={() => printHTML(sponsorInvoiceHTML({ school, sponsor: z }))} className="text-slate-500 hover:underline">Invoice</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
