import { Link } from "react-router-dom";
import { Hotel, Bus, Wrench, Users, Map, PlayCircle, Star, ArrowRight, Mountain, Shield, Clock } from "lucide-react";
import { StarRating } from "../../../components/ui/index";

const services = [
  { icon: Hotel,   label: "Hotels",       sub: "Teahouses to resorts",        to: "/hotels",      bg: "bg-blue-50",   ic: "text-blue-600"   },
  { icon: Bus,     label: "Transport",    sub: "Bus, jeep & helicopter",       to: "/transport",   bg: "bg-green-50",  ic: "text-green-600"  },
  { icon: Wrench,  label: "Gear Rental",  sub: "Camera, gear & bikes",         to: "/rentals",     bg: "bg-orange-50", ic: "text-orange-600" },
  { icon: Users,   label: "Guides",       sub: "Certified local experts",      to: "/guides",      bg: "bg-purple-50", ic: "text-purple-600" },
  { icon: Map,     label: "Itineraries",  sub: "Real-time local updates",      to: "/itineraries", bg: "bg-red-50",    ic: "text-red-600"    },
  { icon: PlayCircle, label: "Videos",   sub: "Destination guides",           to: "/content",     bg: "bg-pink-50",   ic: "text-pink-600"   },
];

const features = [
  { icon: Shield, title: "Verified Partners", desc: "Every hotel, guide and vendor is document-verified by our team before they go live." },
  { icon: Clock,  title: "Real-time Updates", desc: "Local partners push trail conditions, road closures and weather notes daily." },
  { icon: Star,   title: "Honest Reviews",    desc: "Only completed-trip bookings can leave a review — no fake ratings." },
];

const testimonials = [
  { name: "Emily R.", country: "🇬🇧 UK", text: "Found the perfect teahouse and hired a certified Sherpa guide — all in one place. Everest Base Camp done!", rating: 5 },
  { name: "Marco L.", country: "🇮🇹 Italy", text: "The real-time itinerary updates saved us from a flooded trail on the Annapurna Circuit. Priceless info.", rating: 5 },
  { name: "Anika S.", country: "🇩🇪 Germany", text: "Rented camera gear and a bike for Pokhara — super easy. Great prices, excellent condition.", rating: 4 },
];

export default function Home() {
  return (
    <div>
      {/* Hero */}
      <section className="relative min-h-[88vh] flex items-center overflow-hidden">
        <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1486911278844-a81c5267e227?w=1600')] bg-cover bg-center" />
        <div className="absolute inset-0 bg-gradient-to-r from-earth-900/90 via-earth-900/60 to-transparent" />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24">
          <p className="text-summit-400 font-semibold text-sm tracking-widest uppercase mb-4">Nepal's #1 Adventure Platform</p>
          <h1 className="font-display text-5xl md:text-7xl font-bold text-white leading-tight mb-6 max-w-2xl">
            Your Himalayan<br />
            <span className="text-peak-400">Adventure</span> Awaits
          </h1>
          <p className="text-earth-200 text-lg md:text-xl max-w-xl mb-10 leading-relaxed">
            Book hotels, hire certified guides, rent gear, and plan treks with real-time local intel — all from one trusted platform.
          </p>
          <div className="flex flex-wrap gap-4">
            <Link to="/itineraries" className="btn-primary text-base px-8 py-3.5 flex items-center gap-2">
              Explore itineraries <ArrowRight size={18} />
            </Link>
            <Link to="/signup" className="bg-white/15 hover:bg-white/25 backdrop-blur-sm border border-white/30 text-white font-semibold px-8 py-3.5 rounded-lg transition-all">
              List your business
            </Link>
          </div>
          <div className="flex items-center gap-6 mt-12">
            <div className="text-center"><p className="font-display text-3xl font-bold text-white">500+</p><p className="text-earth-300 text-sm">Verified Hotels</p></div>
            <div className="w-px h-10 bg-white/20" />
            <div className="text-center"><p className="font-display text-3xl font-bold text-white">200+</p><p className="text-earth-300 text-sm">Certified Guides</p></div>
            <div className="w-px h-10 bg-white/20" />
            <div className="text-center"><p className="font-display text-3xl font-bold text-white">50+</p><p className="text-earth-300 text-sm">Trek Routes</p></div>
          </div>
        </div>
      </section>

      {/* Services grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="text-center mb-12">
          <p className="text-peak-600 font-semibold text-sm tracking-wider uppercase mb-2">Everything you need</p>
          <h2 className="section-title">Plan your entire trip here</h2>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {services.map(({ icon: Icon, label, sub, to, bg, ic }) => (
            <Link key={to} to={to}
              className="group flex flex-col items-center text-center p-6 rounded-2xl border border-earth-100 hover:border-peak-200 hover:shadow-card-hover transition-all duration-300 bg-white">
              <div className={`w-14 h-14 ${bg} rounded-2xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-300`}>
                <Icon size={26} className={ic} />
              </div>
              <p className="font-semibold text-earth-900 text-sm mb-1">{label}</p>
              <p className="text-earth-400 text-xs">{sub}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* Features */}
      <section className="bg-gradient-to-br from-peak-900 to-earth-900 py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="font-display text-4xl font-bold text-white mb-3">Why adventurers trust us</h2>
            <p className="text-earth-300">Built for serious trekkers, by people who know the mountains.</p>
          </div>
          <div className="grid md:grid-cols-3 gap-8">
            {features.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="text-center p-8 bg-white/5 border border-white/10 rounded-2xl backdrop-blur-sm">
                <div className="w-14 h-14 bg-peak-500/20 rounded-2xl flex items-center justify-center mx-auto mb-5">
                  <Icon size={28} className="text-peak-400" />
                </div>
                <h3 className="font-display text-xl font-semibold text-white mb-3">{title}</h3>
                <p className="text-earth-300 text-sm leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="text-center mb-12">
          <h2 className="section-title mb-3">Travellers love TourGuide UI</h2>
        </div>
        <div className="grid md:grid-cols-3 gap-6">
          {testimonials.map(({ name, country, text, rating }) => (
            <div key={name} className="card p-7">
              <StarRating value={rating} size={18} />
              <p className="text-earth-600 text-sm leading-relaxed mt-4 mb-6 italic">"{text}"</p>
              <div>
                <p className="font-semibold text-earth-900 text-sm">{name}</p>
                <p className="text-earth-400 text-xs">{country}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="bg-summit-50 border-t border-summit-100 py-16 text-center">
        <Mountain size={40} className="text-summit-500 mx-auto mb-4" />
        <h2 className="font-display text-3xl font-bold text-earth-900 mb-3">Ready to start your expedition?</h2>
        <p className="text-earth-500 mb-8">Join thousands of trekkers already planning their Himalayan adventure.</p>
        <div className="flex gap-4 justify-center">
          <Link to="/signup" className="btn-primary px-8 py-3.5">Sign up free</Link>
          <Link to="/itineraries" className="btn-secondary px-8 py-3.5">Browse itineraries</Link>
        </div>
      </section>
    </div>
  );
}
