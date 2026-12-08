import { useEffect } from 'react'
import { Routes, Route, useLocation } from 'react-router-dom'
import { captureAttribution } from './lib/metaPixel.js'
import Home from './pages/Home.jsx'
import VerticalLanding from './pages/VerticalLanding.jsx'
import Signup from './pages/Signup.jsx'
import Success from './pages/Success.jsx'
import Cancel from './pages/Cancel.jsx'
import Welcome from './pages/Welcome.jsx'
import NotFound from './pages/NotFound.jsx'
import TradeWebsiteLanding from './components/TradeWebsiteLanding.jsx'
import electricians from './config/trades/electricians.js'
import hotels from './config/trades/hotels.js'
import ConsentBanner from './components/ConsentBanner.jsx'
import { VERTICALS } from './config/verticals/index.js'

export default function App() {
  const location = useLocation()

  // Remember first-touch UTM/fbclid for lead attribution. PageView itself is
  // handled by the pixel (index.html + automatic pushState tracking).
  useEffect(() => {
    captureAttribution(location.search)
  }, [location.search])

  return (
    <>
    <Routes>
      {/* Platform homepage - industry picker renders from the registry */}
      <Route path="/" element={<Home />} />

      {/* One route per registered vertical — new verticals appear here
          automatically when added to the registry. */}
      {VERTICALS.map((v) => (
        <Route key={v.slug} path={`/${v.slug}`} element={<VerticalLanding config={v} />} />
      ))}

      {/* £99 one-off website landing pages */}
      <Route path="/electricians" element={<TradeWebsiteLanding config={electricians} />} />
      <Route path="/hotels" element={<TradeWebsiteLanding config={hotels} />} />

      <Route path="/signup" element={<Signup />} />
      <Route path="/signup/:vertical" element={<Signup />} />
      {/* Payment-free onboarding for the £99/month offer (single-use emailed link) */}
      <Route path="/welcome/:token" element={<Welcome />} />
      <Route path="/onboarding/success" element={<Success />} />
      <Route path="/onboarding/cancel" element={<Cancel />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
    <ConsentBanner />
    </>
  )
}
