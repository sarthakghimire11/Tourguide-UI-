import { Link } from "react-router-dom";
import { Mountain, Mail, Phone, MapPin } from "lucide-react";

export default function Footer() {
  return (
    <footer className="bg-earth-900 text-earth-200 mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 md:grid-cols-4 gap-10">
        <div className="md:col-span-1">
          <div className="flex items-center gap-2.5 font-display font-bold text-xl text-white mb-4">
            <div className="w-8 h-8 bg-peak-600 rounded-lg flex items-center justify-center">
              <Mountain size={18} className="text-white" />
            </div>
            TourGuide<span className="text-peak-400">UI</span>
          </div>
          <p className="text-sm text-earth-400 leading-relaxed">
            Nepal's premier platform for trekking, mountaineering, and adventure travel — connecting tourists with trusted local partners.
          </p>
        </div>
        <div>
          <p className="font-semibold text-white mb-3">Explore</p>
          <ul className="space-y-2 text-sm">
            {[["Hotels", "/hotels"], ["Transport", "/transport"], ["Rentals", "/rentals"], ["Guides", "/guides"], ["Itineraries", "/itineraries"]].map(([l, h]) => (
              <li key={l}><Link to={h} className="hover:text-peak-400 transition-colors">{l}</Link></li>
            ))}
          </ul>
        </div>
        <div>
          <p className="font-semibold text-white mb-3">Partners</p>
          <ul className="space-y-2 text-sm">
            {[["List your hotel", "/signup"], ["Add transport", "/signup"], ["Rent your gear", "/signup"], ["Become a guide", "/signup"]].map(([l, h]) => (
              <li key={l}><Link to={h} className="hover:text-peak-400 transition-colors">{l}</Link></li>
            ))}
          </ul>
        </div>
        <div>
          <p className="font-semibold text-white mb-3">Contact</p>
          <ul className="space-y-2 text-sm">
            <li className="flex items-center gap-2"><MapPin size={14} className="text-peak-400 shrink-0" /> Thamel, Kathmandu, Nepal</li>
            <li className="flex items-center gap-2"><Phone size={14} className="text-peak-400 shrink-0" /> +977 9800000000</li>
            <li className="flex items-center gap-2"><Mail size={14} className="text-peak-400 shrink-0" /> hello@tourguideui.com</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-earth-800 text-center py-5 text-xs text-earth-500">
        © {new Date().getFullYear()} TourGuide UI. All rights reserved.
      </div>
    </footer>
  );
}
