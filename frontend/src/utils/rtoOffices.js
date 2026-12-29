/* ---------- Tamil Nadu RTO offices ----------
   146 RTO and Unit Offices from the Transport Department's Monthly
   Information Booklet (March 2025), as checked in
   "TamilNadu_RTO_Registration_Details.xlsx". Ooty (TN43, code conflict in
   the booklet) is left out until confirmed.

   The saved value of a vehicle's RTO is the label, e.g. "TN57 - Dindigul".
   Older loans may hold other text (e.g. "TN-57 Dindigul"); it is shown as is.
*/
import { compactRegNo } from './vehicleInfo'

const OFFICES = [
  {"code": "TN61", "label": "TN61 - Ariyalur", "district": "Ariyalur"},
  {"code": "TN22", "label": "TN22 - Meenambakkam (Alandur)", "district": "Chengalpattu"},
  {"code": "TN11", "label": "TN11 - Tambaram", "district": "Chengalpattu"},
  {"code": "TN14", "label": "TN14 - Sholinganallur", "district": "Chengalpattu"},
  {"code": "TN19", "label": "TN19 - Chengalpattu", "district": "Chengalpattu"},
  {"code": "TN19Y", "label": "TN19Y - Thirukazhugundram (Unit Office)", "district": "Chengalpattu"},
  {"code": "TN19Z", "label": "TN19Z - Madurantagam (Unit Office)", "district": "Chengalpattu"},
  {"code": "TN01", "label": "TN01 - Chennai Central (Ayanavaram)", "district": "Chennai"},
  {"code": "TN03", "label": "TN03 - Chennai North-East (Tondiarpet)", "district": "Chennai"},
  {"code": "TN02", "label": "TN02 - Chennai North-West (Anna Nagar)", "district": "Chennai"},
  {"code": "TN04", "label": "TN04 - Chennai East (Basin Bridge)", "district": "Chennai"},
  {"code": "TN05", "label": "TN05 - Chennai North (Vyasarpadi)", "district": "Chennai"},
  {"code": "TN07", "label": "TN07 - Chennai South (Tiruvanmiyur)", "district": "Chennai"},
  {"code": "TN06", "label": "TN06 - Chennai South-East (Mandaveli)", "district": "Chennai"},
  {"code": "TN09", "label": "TN09 - Chennai West (K.K. Nagar)", "district": "Chennai"},
  {"code": "TN10", "label": "TN10 - Chennai South-West (Valasaravakkam)", "district": "Chennai"},
  {"code": "TN66", "label": "TN66 - Coimbatore Central", "district": "Coimbatore"},
  {"code": "TN38", "label": "TN38 - Coimbatore North", "district": "Coimbatore"},
  {"code": "TN99", "label": "TN99 - Coimbatore West", "district": "Coimbatore"},
  {"code": "TN37", "label": "TN37 - Coimbatore South", "district": "Coimbatore"},
  {"code": "TN41", "label": "TN41 - Pollachi", "district": "Coimbatore"},
  {"code": "TN40", "label": "TN40 - Mettupalayam", "district": "Coimbatore"},
  {"code": "TN37Z", "label": "TN37Z - Sulur (Unit Office)", "district": "Coimbatore"},
  {"code": "TN41W", "label": "TN41W - Valparai (Unit Office)", "district": "Coimbatore"},
  {"code": "TN31", "label": "TN31 - Cuddalore", "district": "Cuddalore"},
  {"code": "TN91", "label": "TN91 - Chidambaram", "district": "Cuddalore"},
  {"code": "TN31Z", "label": "TN31Z - Panruti (Unit Office)", "district": "Cuddalore"},
  {"code": "TN31Y", "label": "TN31Y - Neyveli (Unit Office)", "district": "Cuddalore"},
  {"code": "TN91Z", "label": "TN91Z - Virudhachalam (Unit Office)", "district": "Cuddalore"},
  {"code": "TN29", "label": "TN29 - Dharmapuri", "district": "Dharmapuri"},
  {"code": "TN29W", "label": "TN29W - Palacode (Unit Office)", "district": "Dharmapuri"},
  {"code": "TN29Z", "label": "TN29Z - Harur (Unit Office)", "district": "Dharmapuri"},
  {"code": "TN57", "label": "TN57 - Dindigul", "district": "Dindigul"},
  {"code": "TN94", "label": "TN94 - Palani", "district": "Dindigul"},
  {"code": "TN94Z", "label": "TN94Z - Oddanchattiram (Unit Office)", "district": "Dindigul"},
  {"code": "TN57V", "label": "TN57V - Vedachendur (Unit Office)", "district": "Dindigul", "alias": "vedasandur"},
  {"code": "TN57W", "label": "TN57W - Bathalagundu (Unit Office)", "district": "Dindigul", "alias": "vathalagundu batlagundu"},
  {"code": "TN57BV", "label": "TN57BV - Natham (Unit Office)", "district": "Dindigul"},
  {"code": "TN33", "label": "TN33 - Erode East", "district": "Erode"},
  {"code": "TN86", "label": "TN86 - Erode West", "district": "Erode"},
  {"code": "TN36", "label": "TN36 - Gobi", "district": "Erode", "alias": "gobichettipalayam"},
  {"code": "TN56", "label": "TN56 - Perundurai", "district": "Erode"},
  {"code": "TN36W", "label": "TN36W - Bhavani (Unit Office)", "district": "Erode"},
  {"code": "TN36Z", "label": "TN36Z - Sathyamangalam (Unit Office)", "district": "Erode"},
  {"code": "TN15", "label": "TN15 - Ulundurpet", "district": "Kallakurichi"},
  {"code": "TN15MA", "label": "TN15MA - Kallakurichi", "district": "Kallakurichi"},
  {"code": "TN85", "label": "TN85 - Kundrathur", "district": "Kancheepuram"},
  {"code": "TN21", "label": "TN21 - Kancheepuram", "district": "Kancheepuram"},
  {"code": "TN87", "label": "TN87 - Sriperumbudur", "district": "Kancheepuram"},
  {"code": "TN74", "label": "TN74 - Nagercoil", "district": "Kanniyakumari", "alias": "kanyakumari"},
  {"code": "TN75", "label": "TN75 - Marthandam", "district": "Kanniyakumari", "alias": "kanyakumari"},
  {"code": "TN47", "label": "TN47 - Karur", "district": "Karur"},
  {"code": "TN47X", "label": "TN47X - Manmangalam (Unit Office)", "district": "Karur"},
  {"code": "TN47Z", "label": "TN47Z - Kulithalai (Unit Office)", "district": "Karur"},
  {"code": "TN47Y", "label": "TN47Y - Aravankurichi (Unit Office)", "district": "Karur"},
  {"code": "TN24", "label": "TN24 - Krishnagiri", "district": "Krishnagiri"},
  {"code": "TN70", "label": "TN70 - Hosur", "district": "Krishnagiri", "alias": "hozur krishnagiri"},
  {"code": "TN59", "label": "TN59 - Madurai North", "district": "Madurai"},
  {"code": "TN58", "label": "TN58 - Madurai South", "district": "Madurai"},
  {"code": "TN64", "label": "TN64 - Madurai Central", "district": "Madurai"},
  {"code": "TN59Z", "label": "TN59Z - Melur (Unit Office)", "district": "Madurai"},
  {"code": "TN59V", "label": "TN59V - Vadipatti (Unit Office)", "district": "Madurai"},
  {"code": "TN58Z", "label": "TN58Z - Tirumangalam (Unit Office)", "district": "Madurai"},
  {"code": "TN58Y", "label": "TN58Y - Usilampatti (Unit Office)", "district": "Madurai"},
  {"code": "TN82", "label": "TN82 - Mayiladuthurai", "district": "Mayiladuthurai"},
  {"code": "TN82Z", "label": "TN82Z - Sirkali (Unit Office)", "district": "Mayiladuthurai"},
  {"code": "TN51", "label": "TN51 - Nagapattinam", "district": "Nagapattinam"},
  {"code": "TN28", "label": "TN28 - Namakkal North", "district": "Namakkal"},
  {"code": "TN88", "label": "TN88 - Namakkal South", "district": "Namakkal"},
  {"code": "TN34", "label": "TN34 - Thiruchengodu", "district": "Namakkal"},
  {"code": "TN34MA", "label": "TN34MA - Kumarapalayam", "district": "Namakkal"},
  {"code": "TN28Z", "label": "TN28Z - Rasipuram (Unit Office)", "district": "Namakkal"},
  {"code": "TN88Z", "label": "TN88Z - Paramathivelur (Unit Office)", "district": "Namakkal"},
  {"code": "TN43Z", "label": "TN43Z - Gudalur (Unit Office)", "district": "Nilgiris"},
  {"code": "TN46", "label": "TN46 - Perambalur", "district": "Perambalur"},
  {"code": "TN55", "label": "TN55 - Pudukkottai", "district": "Pudukkottai"},
  {"code": "TN55Z", "label": "TN55Z - Aranthangi (Unit Office)", "district": "Pudukkottai"},
  {"code": "TN55Y", "label": "TN55Y - Illupur (Unit Office)", "district": "Pudukkottai"},
  {"code": "TN55BQ", "label": "TN55BQ - Alangudi (Unit Office)", "district": "Pudukkottai"},
  {"code": "TN65", "label": "TN65 - Ramanathapuram", "district": "Ramanathapuram"},
  {"code": "TN65Z", "label": "TN65Z - Paramakudi (Unit Office)", "district": "Ramanathapuram"},
  {"code": "TN73", "label": "TN73 - Ranipet", "district": "Ranipet"},
  {"code": "TN73Z", "label": "TN73Z - Arakkonam (Unit Office)", "district": "Ranipet"},
  {"code": "TN30", "label": "TN30 - Salem West", "district": "Salem"},
  {"code": "TN54", "label": "TN54 - Salem East", "district": "Salem"},
  {"code": "TN90", "label": "TN90 - Salem South", "district": "Salem"},
  {"code": "TN52", "label": "TN52 - Sangagiri", "district": "Salem"},
  {"code": "TN93", "label": "TN93 - Mettur", "district": "Salem"},
  {"code": "TN77", "label": "TN77 - Attur", "district": "Salem"},
  {"code": "TN30W", "label": "TN30W - Omalur (Unit Office)", "district": "Salem"},
  {"code": "TN77Z", "label": "TN77Z - Vazhapadi (Unit Office)", "district": "Salem"},
  {"code": "TN63", "label": "TN63 - Sivagangai", "district": "Sivagangai"},
  {"code": "TN63Z", "label": "TN63Z - Karaikudi (Unit Office)", "district": "Sivagangai"},
  {"code": "TN76", "label": "TN76 - Tenkasi", "district": "Tenkasi"},
  {"code": "TN79", "label": "TN79 - Sankarankoil", "district": "Tenkasi"},
  {"code": "TN76Y", "label": "TN76Y - Alangulam (Unit Office)", "district": "Tenkasi"},
  {"code": "TN49", "label": "TN49 - Thanjavur", "district": "Thanjavur"},
  {"code": "TN68", "label": "TN68 - Kumbakonam", "district": "Thanjavur"},
  {"code": "TN49Y", "label": "TN49Y - Pattukottai (Unit Office)", "district": "Thanjavur"},
  {"code": "TN60", "label": "TN60 - Theni", "district": "Theni"},
  {"code": "TN60Z", "label": "TN60Z - Uthamapalayam (Unit Office)", "district": "Theni"},
  {"code": "TN69", "label": "TN69 - Thoothukkudi", "district": "Thoothukudi", "alias": "tuticorin"},
  {"code": "TN96", "label": "TN96 - Kovilpatti", "district": "Thoothukudi", "alias": "tuticorin"},
  {"code": "TN92", "label": "TN92 - Tiruchendur", "district": "Thoothukudi", "alias": "tuticorin"},
  {"code": "TN45", "label": "TN45 - Tiruchirappalli West", "district": "Tiruchirappalli", "alias": "trichy"},
  {"code": "TN81", "label": "TN81 - Tiruchirappalli East", "district": "Tiruchirappalli", "alias": "trichy"},
  {"code": "TN48", "label": "TN48 - Srirangam", "district": "Tiruchirappalli", "alias": "trichy"},
  {"code": "TN45Z", "label": "TN45Z - Manapparai (Unit Office)", "district": "Tiruchirappalli", "alias": "trichy"},
  {"code": "TN81Z", "label": "TN81Z - Tiruverumbur (Unit Office)", "district": "Tiruchirappalli", "alias": "trichy"},
  {"code": "TN48Z", "label": "TN48Z - Thuraiyur (Unit Office)", "district": "Tiruchirappalli", "alias": "trichy"},
  {"code": "TN48Y", "label": "TN48Y - Musiri (Unit Office)", "district": "Tiruchirappalli", "alias": "trichy"},
  {"code": "TN48X", "label": "TN48X - Lalkudi (Unit Office)", "district": "Tiruchirappalli", "alias": "trichy"},
  {"code": "TN72", "label": "TN72 - Tirunelveli", "district": "Tirunelveli"},
  {"code": "TN72V", "label": "TN72V - Valliyur (Unit Office)", "district": "Tirunelveli"},
  {"code": "TN72U", "label": "TN72U - Ambasamudram (Unit Office)", "district": "Tirunelveli"},
  {"code": "TN83", "label": "TN83 - Vaniyambadi", "district": "Tirupattur"},
  {"code": "TN83MA", "label": "TN83MA - Tirupattur", "district": "Tirupattur"},
  {"code": "TN83Y", "label": "TN83Y - Ambur (Unit Office)", "district": "Tirupattur"},
  {"code": "TN39", "label": "TN39 - Tiruppur North", "district": "Tiruppur"},
  {"code": "TN42", "label": "TN42 - Tiruppur South", "district": "Tiruppur"},
  {"code": "TN78", "label": "TN78 - Dharapuram", "district": "Tiruppur"},
  {"code": "TN78MA", "label": "TN78MA - Udumalpet", "district": "Tiruppur"},
  {"code": "TN39Z", "label": "TN39Z - Avinashi (Unit Office)", "district": "Tiruppur"},
  {"code": "TN42Y", "label": "TN42Y - Kangayam (Unit Office)", "district": "Tiruppur"},
  {"code": "TN18", "label": "TN18 - Red Hills", "district": "Tiruvallur"},
  {"code": "TN13", "label": "TN13 - Ambattur", "district": "Tiruvallur"},
  {"code": "TN20", "label": "TN20 - Tiruvallur", "district": "Tiruvallur"},
  {"code": "TN12", "label": "TN12 - Poonamalle", "district": "Tiruvallur"},
  {"code": "TN18Y", "label": "TN18Y - Gummidipoondi (Unit Office)", "district": "Tiruvallur"},
  {"code": "TN20X", "label": "TN20X - Thiruthani (Unit Office)", "district": "Tiruvallur"},
  {"code": "TN25", "label": "TN25 - Tiruvannamalai", "district": "Tiruvannamalai"},
  {"code": "TN97", "label": "TN97 - Arani", "district": "Tiruvannamalai"},
  {"code": "TN97Z", "label": "TN97Z - Cheyyar (Unit Office)", "district": "Tiruvannamalai"},
  {"code": "TN50", "label": "TN50 - Tiruvarur", "district": "Tiruvarur"},
  {"code": "TN50Z", "label": "TN50Z - Mannarkudi (Unit Office)", "district": "Tiruvarur"},
  {"code": "TN50Y", "label": "TN50Y - Thiruthuraipoondi (Unit Office)", "district": "Tiruvarur"},
  {"code": "TN23", "label": "TN23 - Vellore", "district": "Vellore"},
  {"code": "TN23T", "label": "TN23T - Gudiyatham (Unit Office)", "district": "Vellore"},
  {"code": "TN32", "label": "TN32 - Villupuram", "district": "Villupuram"},
  {"code": "TN16", "label": "TN16 - Tindivanam", "district": "Villupuram"},
  {"code": "TN16Z", "label": "TN16Z - Gingee (Unit Office)", "district": "Villupuram"},
  {"code": "TN67", "label": "TN67 - Virudhunagar", "district": "Virudhunagar"},
  {"code": "TN84", "label": "TN84 - Srivilliputhur", "district": "Virudhunagar"},
  {"code": "TN95", "label": "TN95 - Sivakasi", "district": "Virudhunagar"},
  {"code": "TN67W", "label": "TN67W - Aruppukottai (Unit Office)", "district": "Virudhunagar"},
  {"code": "TN84U", "label": "TN84U - Rajapalayam (Unit Office)", "district": "Virudhunagar"}

]

// "TN57BV" -> number "57", suffix "BV"
const split = (code) => {
  const m = code.match(/^TN(\d{2})([A-Z]*)$/)
  return { num: m[1], suffix: m[2] }
}

const squash = (text) => String(text ?? '').toLowerCase().replace(/[\s.\-()]+/g, '')

/** All offices, in code order: TN01, TN02 ... TN57, TN57BV, TN57V ... */
export const RTO_OFFICES = OFFICES.map((o) => ({
  ...o,
  ...split(o.code),
  value: o.label,
  sub: o.district,
  search: squash(`${o.label} ${o.district} ${o.alias || ''}`),
})).sort((a, b) => a.num.localeCompare(b.num) || a.suffix.length - b.suffix.length || a.suffix.localeCompare(b.suffix))

const LABELS = new Set(RTO_OFFICES.map((o) => o.value))
export const isListedRto = (value) => LABELS.has(value)

/**
 * Offices matching what was typed: a code ("57", "tn 57", "TN57V"), a place
 * or a district. Code matches come first.
 */
export const searchRto = (options, query) => {
  const q = squash(query)
  if (!q) return options
  const code = q.replace(/^tn/, '')
  const byCode = []
  const byName = []
  for (const o of options) {
    const c = o.code.toLowerCase()
    if (c.startsWith(q) || c.slice(2).startsWith(code)) byCode.push(o)
    else if (o.search.includes(q)) byName.push(o)
  }
  return [...byCode, ...byName]
}

/**
 * The office for a Tamil Nadu vehicle number, or "" if not known.
 * "TN 57 AB 1234" -> "TN57 - Dindigul". A Unit Office has its own series
 * letters: "TN 57 BV 1234" -> "TN57BV - Natham (Unit Office)".
 */
export const rtoFromRegNo = (regNo) => {
  const m = compactRegNo(regNo).match(/^TN(\d{1,2})([A-Z]{0,3})\d{1,4}$/)
  if (!m) return ''
  const num = m[1].padStart(2, '0')
  const series = m[2]
  let best = null
  for (const o of RTO_OFFICES) {
    if (o.num !== num || !series.startsWith(o.suffix)) continue
    if (!best || o.suffix.length > best.suffix.length) best = o
  }
  return best ? best.value : ''
}
