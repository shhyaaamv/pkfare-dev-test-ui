import s from './ui.module.css';
export const Spinner = ({ size = 18 }: { size?: number }) => <span className={s.spinner} style={{ width: size, height: size }} role="status" aria-label="Loading" />;
