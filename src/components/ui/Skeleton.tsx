import s from './ui.module.css';
/** `plain` drops the per-block shine so a parent (e.g. a skeleton card) can sweep one shine across everything. */
export const Skeleton = ({ width = '100%', height = 16, plain = false }: { width?: number | string; height?: number | string; plain?: boolean }) => <div className={`${s.skeleton} ${plain ? s.skeletonPlain : ''}`} style={{ width, height }} />;
