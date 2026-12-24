export interface Project {
  id: string;
  name: string;
  description: string;
  icon: string;
  category: string;
  tags: string[];
  link?: string;
  github?: string;
  featured?: boolean;
  pinned?: boolean;
  order?: number;
  hidden?: boolean;
}
