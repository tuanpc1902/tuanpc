import { lazy, type ComponentType, type LazyExoticComponent, type ReactNode } from 'react';
import {
  AppstoreOutlined,
  BarChartOutlined,
  FileTextOutlined,
  FolderOpenOutlined,
  HomeOutlined,
  IdcardOutlined,
  SolutionOutlined,
} from '@ant-design/icons';

export type AdminGroup = 'site' | 'data' | 'legacy';

interface Bilingual {
  vi: string;
  en: string;
}

export interface AdminSection {
  id: string;
  /** Path under /admin; the overview is the empty string. */
  path: string;
  group: AdminGroup;
  icon: ReactNode;
  title: Bilingual;
  description: Bilingual;
  Component: LazyExoticComponent<ComponentType>;
}

/**
 * Every admin screen is listed here once. A section is a folder in src/admin/sections/<id>/ with a
 * default-exported component, its own styles and its own strings.ts; nothing else needs to change
 * when a section grows. Titles and descriptions live here so the shell can show them in the page
 * header and the navigation.
 */
export const ADMIN_SECTIONS: AdminSection[] = [
  {
    id: 'overview',
    path: '',
    group: 'site',
    icon: <HomeOutlined />,
    title: { vi: 'Tổng quan', en: 'Overview' },
    description: {
      vi: 'Tình trạng trang công khai và những việc còn thiếu.',
      en: 'The state of the public site and what is still missing.',
    },
    Component: lazy(() => import('./sections/overview')),
  },
  {
    id: 'experience',
    path: 'experience',
    group: 'site',
    icon: <SolutionOutlined />,
    title: { vi: 'Kinh nghiệm', en: 'Experience' },
    description: {
      vi: 'Công việc và những việc đã làm, hiện ở mục Kinh nghiệm của trang chủ.',
      en: 'Jobs and what you did, shown in the Experience section of the homepage.',
    },
    Component: lazy(() => import('./sections/experience')),
  },
  {
    id: 'content',
    path: 'content',
    group: 'site',
    icon: <FileTextOutlined />,
    title: { vi: 'Chữ trên trang chủ', en: 'Homepage text' },
    description: {
      vi: 'Sửa chữ tiếng Việt và tiếng Anh của trang chủ.',
      en: 'Edit the Vietnamese and English text of the homepage.',
    },
    Component: lazy(() => import('./sections/content')),
  },
  {
    id: 'profile',
    path: 'profile',
    group: 'site',
    icon: <IdcardOutlined />,
    title: { vi: 'Hồ sơ và liên kết', en: 'Profile and links' },
    description: {
      vi: 'Email công khai, liên kết GitHub, Facebook và các thiết lập khác.',
      en: 'Public email, GitHub and Facebook links and other settings.',
    },
    Component: lazy(() => import('./sections/profile')),
  },
  {
    id: 'cv',
    path: 'cv',
    group: 'site',
    icon: <FolderOpenOutlined />,
    title: { vi: 'CV', en: 'CV' },
    description: {
      vi: 'Tải CV lên, thay CV và bật hoặc tắt nút Xem CV.',
      en: 'Upload or replace the CV and turn the View CV button on or off.',
    },
    Component: lazy(() => import('./sections/cv')),
  },
  {
    id: 'traffic',
    path: 'traffic',
    group: 'data',
    icon: <BarChartOutlined />,
    title: { vi: 'Lượt truy cập', en: 'Traffic' },
    description: {
      vi: 'Lượt xem trang và lượt bấm của nhà tuyển dụng.',
      en: 'Page views and clicks from recruiters.',
    },
    Component: lazy(() => import('./sections/traffic')),
  },
  {
    id: 'projects',
    path: 'legacy/projects',
    group: 'legacy',
    icon: <AppstoreOutlined />,
    title: { vi: 'Dự án', en: 'Projects' },
    description: {
      vi: 'Dữ liệu cũ. Trang công khai hiện không hiển thị dự án.',
      en: 'Old data. The public site does not show projects at the moment.',
    },
    Component: lazy(() => import('./sections/projects')),
  },
];

export const GROUP_ORDER: AdminGroup[] = ['site', 'data', 'legacy'];
