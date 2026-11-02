import { motion } from 'framer-motion';
import { useLocation, useOutlet } from 'react-router-dom';

/**
 * Animates the routed outlet in. No exit animation on purpose: with AnimatePresence the exit never finished
 * when the leaving page held shared-layout (layoutId) pills that had been animated, leaving the old page mounted.
 */
export function PageTransition() {
  const { pathname } = useLocation();
  const outlet = useOutlet();
  return (
    <motion.div key={pathname} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}>
      {outlet}
    </motion.div>
  );
}
