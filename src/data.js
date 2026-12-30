export const CITIES = {
  lagos: { id:'lagos', name:'Lagos', country:'Nigeria', center:[6.5244,3.3792], currency:'NGN', symbol:'₦', rate:1 },
  houston: { id:'houston', name:'Houston', country:'USA', center:[29.7604,-95.3698], currency:'USD', symbol:'$', rate:1/1550 },
}
export const PLACES = [
  // Lagos
  {id:'lekki',city:'lagos',name:'Lekki Phase 1',area:'Lekki',lat:6.4474,lng:3.4720,icon:'🏠'},
  {id:'vi',city:'lagos',name:'Victoria Island',area:'Adeola Odeku St',lat:6.4281,lng:3.4219,icon:'🏢'},
  {id:'ikeja',city:'lagos',name:'Ikeja City Mall',area:'Alausa, Ikeja',lat:6.6143,lng:3.3578,icon:'🛍️'},
  {id:'airport-los',city:'lagos',name:'Murtala Muhammed Airport',area:'Ikeja',lat:6.5774,lng:3.3212,icon:'✈️'},
  {id:'yaba',city:'lagos',name:'Yaba — Tejuosho Market',area:'Yaba',lat:6.5095,lng:3.3711,icon:'🛒'},
  {id:'surulere',city:'lagos',name:'Surulere — National Stadium',area:'Surulere',lat:6.4969,lng:3.3639,icon:'🏟️'},
  {id:'ajah',city:'lagos',name:'Ajah — Abraham Adesanya',area:'Ajah',lat:6.4670,lng:3.5880,icon:'📍'},
  {id:'ikoyi',city:'lagos',name:'Ikoyi — Awolowo Road',area:'Ikoyi',lat:6.4520,lng:3.4330,icon:'🌴'},
  {id:'unilag',city:'lagos',name:'University of Lagos',area:'Akoka',lat:6.5158,lng:3.3897,icon:'🎓'},
  {id:'festac',city:'lagos',name:'Festac Town',area:'Amuwo-Odofin',lat:6.4667,lng:3.2833,icon:'📍'},
  {id:'gbagada',city:'lagos',name:'Gbagada',area:'Gbagada Expressway',lat:6.5530,lng:3.3910,icon:'📍'},
  {id:'oshodi',city:'lagos',name:'Oshodi Transport Interchange',area:'Oshodi',lat:6.5553,lng:3.3415,icon:'🚌'},
  // Houston
  {id:'downtown-hou',city:'houston',name:'Downtown Houston',area:'Main St',lat:29.7604,lng:-95.3698,icon:'🏢'},
  {id:'galleria',city:'houston',name:'The Galleria',area:'Westheimer Rd',lat:29.7396,lng:-95.4617,icon:'🛍️'},
  {id:'iah',city:'houston',name:'George Bush Intercontinental Airport',area:'IAH',lat:29.9902,lng:-95.3368,icon:'✈️'},
  {id:'medical',city:'houston',name:'Texas Medical Center',area:'Fannin St',lat:29.7089,lng:-95.4019,icon:'🏥'},
  {id:'museum',city:'houston',name:'Museum District',area:'Binz St',lat:29.7258,lng:-95.3905,icon:'🏛️'},
  {id:'katy',city:'houston',name:'Katy',area:'Grand Parkway',lat:29.7858,lng:-95.8244,icon:'🏠'},
  {id:'sugarland',city:'houston',name:'Sugar Land Town Square',area:'Sugar Land',lat:29.5975,lng:-95.6205,icon:'📍'},
  {id:'nrg',city:'houston',name:'NRG Stadium',area:'Kirby Dr',lat:29.6847,lng:-95.4107,icon:'🏟️'},
  {id:'uh',city:'houston',name:'University of Houston',area:'Cullen Blvd',lat:29.7199,lng:-95.3422,icon:'🎓'},
  {id:'midtown',city:'houston',name:'Midtown Houston',area:'Bagby St',lat:29.7420,lng:-95.3800,icon:'🌆'},
]
export const CLASSES = [
  {id:'bike',name:'StackBike',desc:'Fastest through traffic',seats:1,eta:2,base:400,perKm:180,perMin:25,icon:'🏍️',img:'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?w=600&q=70&auto=format&fit=crop'},
  {id:'economy',name:'Economy',desc:'Everyday rides, great value',seats:4,eta:4,base:800,perKm:320,perMin:45,icon:'🚗',img:'https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?w=600&q=70&auto=format&fit=crop'},
  {id:'comfort',name:'Comfort',desc:'Newer cars, extra legroom',seats:4,eta:6,base:1400,perKm:520,perMin:70,icon:'🚙',img:'https://images.unsplash.com/photo-1502877338535-766e1452684a?w=600&q=70&auto=format&fit=crop'},
  {id:'xl',name:'StackXL',desc:'Groups up to 6 riders',seats:6,eta:8,base:2000,perKm:720,perMin:95,icon:'🚐',img:'https://images.unsplash.com/photo-1449965408869-eaa3f722e40d?w=600&q=70&auto=format&fit=crop'},
]
const img = id => `https://images.unsplash.com/${id}?w=160&q=70&auto=format&fit=crop`
export const DRIVERS = [
  {id:1,name:'Tunde Adebayo',rating:4.92,trips:2841,car:'Toyota Corolla',color:'Silver',plate:'LSD-482-KJ',photo:img('photo-1506794778202-cad84cf45f1d'),city:'lagos',classes:['economy','comfort'],online:true},
  {id:2,name:'Chiamaka Okafor',rating:4.97,trips:1930,car:'Honda Accord',color:'Black',plate:'APP-731-GE',photo:img('photo-1531123897727-8f129e1688ce'),city:'lagos',classes:['comfort','xl'],online:true},
  {id:3,name:'Segun Balogun',rating:4.85,trips:3412,car:'TVS King Bike',color:'Yellow',plate:'FKJ-209-QA',photo:img('photo-1500648767791-00dcc994a43e'),city:'lagos',classes:['bike'],online:true},
  {id:4,name:'Fatima Bello',rating:4.94,trips:1204,car:'Hyundai Elantra',color:'White',plate:'KJA-556-TY',photo:img('photo-1494790108377-be9c29b29330'),city:'lagos',classes:['economy'],online:true},
  {id:5,name:'Marcus Johnson',rating:4.91,trips:2618,car:'Tesla Model 3',color:'Pearl White',plate:'TXR-8841',photo:img('photo-1472099645785-5658abf4ff4e'),city:'houston',classes:['comfort','economy'],online:true},
  {id:6,name:'Sofia Ramirez',rating:4.96,trips:1755,car:'Toyota RAV4',color:'Blue',plate:'HOU-2290',photo:img('photo-1438761681033-6461ffad8d80'),city:'houston',classes:['xl','comfort'],online:true},
  {id:7,name:'James Carter',rating:4.88,trips:3102,car:'Ford Escape',color:'Grey',plate:'TXL-5517',photo:img('photo-1507003211169-0a1dd7228f2d'),city:'houston',classes:['economy','xl'],online:false},
  {id:8,name:'Aisha Lawal',rating:4.99,trips:987,car:'Kia Rio',color:'Red',plate:'LND-118-BQ',photo:img('photo-1544005313-94ddf0286df2'),city:'lagos',classes:['economy'],online:true},
]
export const PROMOS = [
  {code:'STACK20',desc:'20% off your next ride',pct:20},
  {code:'LAGOSLOVE',desc:'15% off Lagos rides',pct:15},
  {code:'FIRSTSTACK',desc:'25% off first ride',pct:25},
]
export const SEED_TRIPS = [
  {id:'SR-9041',date:'2026-12-28 09:14',from:'Lekki Phase 1',to:'Victoria Island',cls:'Economy',fare:3850,city:'lagos',status:'completed',driver:'Tunde Adebayo',rating:5},
  {id:'SR-9036',date:'2026-12-27 18:42',from:'Ikeja City Mall',to:'Murtala Muhammed Airport',cls:'Comfort',fare:7200,city:'lagos',status:'completed',driver:'Chiamaka Okafor',rating:5},
  {id:'SR-9029',date:'2026-12-26 07:30',from:'Yaba — Tejuosho Market',to:'University of Lagos',cls:'StackBike',fare:1150,city:'lagos',status:'completed',driver:'Segun Balogun',rating:4},
  {id:'SR-9018',date:'2026-12-24 21:05',from:'Downtown Houston',to:'The Galleria',cls:'Economy',fare:27900,city:'houston',status:'completed',driver:'Marcus Johnson',rating:5},
  {id:'SR-9011',date:'2026-12-23 12:20',from:'Surulere — National Stadium',to:'Ikoyi — Awolowo Road',cls:'Economy',fare:0,city:'lagos',status:'cancelled',driver:'—',rating:0},
]
export const FAQS = [
  ['How does StackRide pricing work?','Fare = base + distance + time for your car class, shown upfront before you confirm. Surge is labelled clearly when demand is high. Demo prices are illustrative.'],
  ['Can I pay by bank transfer?','Yes — Paystack checkout supports card, bank transfer, USSD, bank, QR and mobile money for ride fares and wallet top-ups, verified server-side. Test mode moves no real money; cash and wallet also work.'],
  ['How do I share my trip?','During a live trip, tap Share trip for a tracking link family can open without an account. You can also chat with your driver, split the fare, and use SOS in the trip screen.'],
  ['Can I schedule a ride?','Yes. Pick Schedule in the booking panel, choose date and time, and your driver is matched ahead of pickup.'],
  ['How do drivers get paid?','Drivers see earnings, trips and payouts in the driver dashboard. Payouts go to their bank account on a weekly cycle in the full build.'],
  ['Is StackRide a real service?','StackRide is a concept demo by IFE STACK showing a complete ride-hailing product. Drivers, trips and prices are sample data — no real rides are dispatched.'],
]
export function haversine(a,b){const R=6371,dLa=(b.lat-a.lat)*Math.PI/180,dLo=(b.lng-a.lng)*Math.PI/180;const x=Math.sin(dLa/2)**2+Math.cos(a.lat*Math.PI/180)*Math.cos(b.lat*Math.PI/180)*Math.sin(dLo/2)**2;return 2*R*Math.asin(Math.sqrt(x))}
export function routeStats(from,to){const straight=haversine(from,to);const km=Math.max(0.8,straight*1.35);const mins=Math.max(4,Math.round(km/28*60));return{km:+km.toFixed(1),mins}}
export function fareFor(cls,stats,surge=1){return Math.round((cls.base+cls.perKm*stats.km+cls.perMin*stats.mins)*surge/50)*50}
export function money(ngn,city){if(city==='houston')return '$'+(ngn/1550).toFixed(2);return '₦'+Math.round(ngn).toLocaleString()}
