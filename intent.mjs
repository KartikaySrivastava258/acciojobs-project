// Character trigrams tolerate typos across scripts. Examples are authored
// prototypes. The score measures similarity, never probability of delivery.
const examples = {
  prepaid: ["send me a payment url", "pay by card", "can i use gpay", "pay digitally",
    "qr code bhej do", "link bhejna payment ke liye", "कार्ड से पैसे देने हैं", "கார்டில் பணம் செலுத்த"],
  rto: ["send it back", "take this parcel back", "i did not place this order",
    "i no longer need it", "parcel wapis bhej do", "mujhe ye parcel nahi lena",
    "इसे लौटा दो", "मुझे सामान नहीं लेना", "பார்சலை திருப்பி அனுப்பு"],
  human: ["connect me to support", "speak with a person", "get me a supervisor",
    "kisi se baat karni hai", "किसी से बात करनी है", "உதவியாளரிடம் பேச வேண்டும்"],
  address: ["change my location", "house number is missing", "fix my street",
    "ghar ka number badalna hai", "घर का नंबर बदलना है", "வீட்டு எண்ணை மாற்றவும்"],
};
function features(text) {
  const s = " " + text.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu," ").trim() + " ";
  const grams = new Set();
  for(let i=0;i+2<s.length;i++) grams.add(s.slice(i,i+3));
  return grams;
}
const prototypes = Object.entries(examples).map(([label,items]) => [label,items.map(features)]);
export function classify(text) {
  const input=features(text);
  if(input.size<5)return null;
  const ranked=prototypes.map(([label,items])=>{
    const score=Math.max(...items.map(sample=>{
      let shared=0;
      for(const token of sample) if(input.has(token)) shared++;
      return 2*shared/(input.size+sample.size);
    }));
    return {label,score};
  }).sort((a,b)=>b.score-a.score);
  const [best,second]=ranked;
  if(best.score<0.48)return null;
  if(best.score<0.67||best.score-second.score<0.14)return {label:"review",score:best.score};
  return best;
}
