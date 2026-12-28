const PATHS = {
  back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', plus: 'M12 5v14M5 12h14', check: 'M5 12.5l4.5 4.5L19 7.5',
  trash: 'M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13', up: 'M6 14.5l6-6 6 6', down: 'M6 9.5l6 6 6-6',
  pause: 'M9 5v14M15 5v14', play: 'M8 5l11 7-11 7z',
  download: 'M12 4v11M7 10.5l5 5 5-5M5 20h14', share: 'M12 15V4M7.5 8.5L12 4l4.5 4.5M5 13v7h14v-7',
  page: 'M6 3h12v18H6zM9 8h6M9 12h6M9 16h4', close: 'M6 6l12 12M18 6L6 18', copy: 'M9 9h11v11H9zM5 15H4V4h11v1', alert: 'M12 4L2.5 20h19zM12 10v4.5M12 17v.5',
};
export type IconName = keyof typeof PATHS;
export const Icon = ({ name }: { name: IconName }) => (
  <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATHS[name]} /></svg>
);
