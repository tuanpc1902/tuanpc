import { translations } from '~alias~/lib/translations';

type Key = keyof typeof translations.vi;
interface Bilingual {
  vi: string;
  en: string;
}

export interface FieldDef {
  key: Key;
  label: Bilingual;
  /** One short line on where the text appears or what it is for */
  hint?: Bilingual;
}

export interface GroupDef {
  id: string;
  title: Bilingual;
  description: Bilingual;
  fields: FieldDef[];
}

const f = (key: Key, vi: string, en: string, hintVi?: string, hintEn?: string): FieldDef => ({
  key,
  label: { vi, en },
  ...(hintVi && hintEn ? { hint: { vi: hintVi, en: hintEn } } : {}),
});

/**
 * The homepage text, grouped the way the page is laid out. Only keys the public page really shows
 * are listed here; every other key in translations.ts lands in the "older text" group at the end.
 */
export const GROUPS: GroupDef[] = [
  {
    id: 'hero',
    title: { vi: 'Giới thiệu đầu trang', en: 'Top of the page' },
    description: {
      vi: 'Phần nhà tuyển dụng thấy đầu tiên: tiêu đề, đoạn giới thiệu và bảng tóm tắt.',
      en: 'What recruiters see first: the headline, the intro and the quick summary.',
    },
    fields: [
      f('homeJavaHeadline', 'Tiêu đề lớn', 'Main headline'),
      f('homeJavaIntro', 'Đoạn giới thiệu', 'Intro paragraph', 'Có chỗ trống cho số năm kinh nghiệm.', 'Has a slot for the years of experience.'),
      f('viewCV', 'Nút Xem CV', 'View CV button', 'Hiện khi đã có CV, ở đầu trang và ở mục Liên hệ.', 'Shown once a CV exists, at the top and in Contact.'),
      f('homeSeeSkills', 'Nút Xem kỹ năng', 'See skills button', 'Thay cho nút Xem CV khi chưa có CV.', 'Replaces the View CV button while there is no CV.'),
      f('homeHeroFactsLabel', 'Tên bảng tóm tắt', 'Summary box name', 'Chỉ đọc bằng trình đọc màn hình.', 'Read only by screen readers.'),
      f('homeHeroFactRole', 'Nhãn: vị trí', 'Label: role'),
      f('homeHeroFactRoleValue', 'Giá trị: vị trí', 'Value: role'),
      f('homeHeroFactExperience', 'Nhãn: kinh nghiệm', 'Label: experience'),
      f('homeHeroFactStack', 'Nhãn: công nghệ chính', 'Label: main stack'),
      f('homeHeroFactStackValue', 'Giá trị: công nghệ chính', 'Value: main stack'),
      f('homeHeroFactContact', 'Nhãn: email', 'Label: email'),
    ],
  },
  {
    id: 'nav',
    title: { vi: 'Menu và lối tắt', en: 'Menu and shortcuts' },
    description: {
      vi: 'Chữ trên thanh menu đầu trang và liên kết nhảy qua phần đầu.',
      en: 'Text in the top menu and the skip link.',
    },
    fields: [
      f('homeSkills', 'Menu: Kỹ năng', 'Menu: Skills', 'Cũng là tiêu đề mục Kỹ năng.', 'Also the Skills section title.'),
      f('homeHowIWork', 'Menu: Cách tôi làm việc', 'Menu: How I work', 'Cũng là tiêu đề mục này.', 'Also that section title.'),
      f('homeExperience', 'Menu: Kinh nghiệm', 'Menu: Experience', 'Cũng là tiêu đề mục Kinh nghiệm.', 'Also the Experience section title.'),
      f('homeContact', 'Menu và nút: Liên hệ', 'Menu and button: Contact'),
      f('homeSkipLink', 'Liên kết “Đến nội dung chính”', '“Skip to main content” link', 'Chỉ hiện khi bấm phím Tab.', 'Shown only when pressing Tab.'),
    ],
  },
  {
    id: 'skills',
    title: { vi: 'Kỹ năng', en: 'Skills' },
    description: {
      vi: 'Các dòng công nghệ và lời dẫn tới mã nguồn công khai.',
      en: 'The technology rows and the lead-in to the public code.',
    },
    fields: [
      f('homeSkills2ProofTitle', 'Tiêu đề phần minh chứng', 'Proof block title'),
      f('homeSkills2ProofIntro', 'Lời dẫn phần minh chứng', 'Proof block intro'),
      f('homeSkills2RowSpring', 'Dòng: Java và Spring', 'Row: Java and Spring'),
      f('homeSkills2RowJobs', 'Dòng: tác vụ nền', 'Row: background jobs'),
      f('homeSkills2RowTests', 'Dòng: kiểm thử', 'Row: testing'),
      f('homeSkills2RowWeb', 'Dòng: web', 'Row: web'),
      f('homeSkills2RowPhp', 'Dòng: PHP và hạ tầng', 'Row: PHP and infrastructure'),
      f('homeSkills2AlsoTitle', 'Tiêu đề: đã dùng, chưa có mã nguồn', 'Title: also used, no public code'),
    ],
  },
  {
    id: 'how',
    title: { vi: 'Cách tôi làm việc', en: 'How I work' },
    description: {
      vi: 'Bốn việc làm tiêu biểu và danh sách repository công khai.',
      en: 'Four typical practices and the list of public repositories.',
    },
    fields: [
      f('homeWorkTestsTitle', 'Việc 1: tiêu đề (kiểm thử)', 'Practice 1: title (tests)'),
      f('homeWorkTestsText', 'Việc 1: mô tả', 'Practice 1: text'),
      f('homeWorkJobsTitle', 'Việc 2: tiêu đề (tác vụ nền)', 'Practice 2: title (background jobs)'),
      f('homeWorkJobsText', 'Việc 2: mô tả', 'Practice 2: text'),
      f('homeWorkDeployTitle', 'Việc 3: tiêu đề (triển khai)', 'Practice 3: title (deployment)'),
      f('homeWorkDeployText', 'Việc 3: mô tả', 'Practice 3: text'),
      f('homeWorkToolsTitle', 'Việc 4: tiêu đề (công cụ)', 'Practice 4: title (tools)'),
      f('homeWorkToolsText', 'Việc 4: mô tả', 'Practice 4: text'),
      f('homeWorkRepos', 'Tiêu đề danh sách repository', 'Repository list title'),
      f('homeWorkReposIntro', 'Lời dẫn danh sách repository', 'Repository list intro'),
      f('homeWorkReposShow', 'Nút mở danh sách', 'Button: show the list', 'Có chỗ trống cho số repository.', 'Has a slot for the number of repositories.'),
      f('homeWorkReposHide', 'Nút thu gọn danh sách', 'Button: hide the list'),
      f('homeSourceCode', 'Liên kết “Mã nguồn”', '“Source code” link'),
      f('homeWorkRepoSpringTest', 'Repository: spring-test-example', 'Repository: spring-test-example'),
      f('homeWorkRepoCleanup', 'Repository: user-login-fail-cleanup', 'Repository: user-login-fail-cleanup'),
      f('homeWorkRepoBakery', 'Repository: tiembanhkimnhu', 'Repository: tiembanhkimnhu'),
      f('homeWorkRepoGift', 'Repository: giftcraft', 'Repository: giftcraft'),
      f('homeWorkRepoJira', 'Repository: jira-assistant', 'Repository: jira-assistant'),
      f('homeWorkRepoDev', 'Repository: dev-assistan', 'Repository: dev-assistan'),
      f('homeWorkRepoSlack', 'Repository: slack-reply-thread', 'Repository: slack-reply-thread'),
    ],
  },
  {
    id: 'contact',
    title: { vi: 'Liên hệ', en: 'Contact' },
    description: {
      vi: 'Lời kêu gọi ở cuối trang. Email và liên kết sửa ở mục Hồ sơ và liên kết.',
      en: 'The call to action at the bottom. Email and links are edited in Profile and links.',
    },
    fields: [
      f('homeContactHeading', 'Tiêu đề mục Liên hệ', 'Contact section title'),
      f('homeContact2Lead', 'Lời nhắn dưới tiêu đề', 'Line under the title'),
    ],
  },
  {
    id: 'footer',
    title: { vi: 'Chân trang và bản in', en: 'Footer and print' },
    description: {
      vi: 'Chữ ở cuối trang và nút in.',
      en: 'Text at the end of the page and the print button.',
    },
    fields: [
      f('homeFooterBackToTop', 'Liên kết “Lên đầu trang”', '“Back to top” link'),
      f('homeFooterBuiltWith', 'Câu giới thiệu công nghệ của trang', 'Line about how the site is built'),
      f('homeFooterSource', 'Liên kết mã nguồn của trang', 'Link to the site source code'),
      f('homeFooterNavLabel', 'Tên nhóm liên kết cuối trang', 'Footer links group name', 'Chỉ đọc bằng trình đọc màn hình.', 'Read only by screen readers.'),
      f('seoPrint', 'Nút in / lưu PDF', 'Print / save as PDF button'),
    ],
  },
  {
    id: 'seo',
    title: { vi: 'Tên và mô tả cho Google', en: 'Name and search description' },
    description: {
      vi: 'Chữ hiện trên tab trình duyệt, kết quả tìm kiếm và khi chia sẻ liên kết.',
      en: 'Text shown on the browser tab, in search results and when the link is shared.',
    },
    fields: [
      f('fullName', 'Họ tên', 'Full name', 'Dùng ở tab trình duyệt và dữ liệu cho Google.', 'Used on the browser tab and in search data.'),
      f('homeJavaMetaDescription', 'Mô tả cho Google', 'Search result description', 'Nên dài khoảng 150 đến 160 ký tự.', 'Aim for about 150 to 160 characters.'),
    ],
  },
];

export const OTHER_GROUP_ID = 'other';

/** Keys the public page does not show (older sections that were removed) */
export function otherKeys(): Key[] {
  const known = new Set<string>(GROUPS.flatMap((g) => g.fields.map((x) => x.key)));
  return (Object.keys(translations.vi) as Key[]).filter((k) => !known.has(k));
}

/** What a {slot} in a text is replaced with on the page */
export const PLACEHOLDER_MEANING: Record<string, Bilingual> = {
  experience: { vi: 'số năm kinh nghiệm, trang tự tính', en: 'the years of experience, calculated by the page' },
  n: { vi: 'số repository, trang tự đếm', en: 'the number of repositories, counted by the page' },
};

export const placeholdersOf = (text: string): string[] =>
  Array.from(new Set(Array.from(text.matchAll(/\{([A-Za-z]+)\}/g), (m) => m[1])));
