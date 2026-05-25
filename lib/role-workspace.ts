import { utils, writeFile } from 'xlsx';

export type RoleKind = 'designer' | 'affiliate';
export type ListingStatus = 'draft' | 'pending' | 'approved' | 'published';

export type WorkspaceApplication = {
  role: RoleKind;
  id: string;
  createdAt: string;
  updatedAt: string;
  status: 'pending' | 'approved' | 'rejected';
  data: Record<string, string>;
};

export type WorkspaceItem = {
  id: string;
  title: string;
  category: string;
  status: ListingStatus;
  image: string;
  price?: string;
  subtitle?: string;
  sources: string[];
  details: string[];
  createdAt: string;
  updatedAt: string;
};

const STORAGE_KEYS = {
  application: {
    designer: 'jk-designer-application',
    affiliate: 'jk-affiliate-application',
  },
  items: {
    designer: 'jk-designer-listings',
    affiliate: 'jk-affiliate-listings',
  },
} as const;

const DEFAULT_APPLICATIONS: Record<RoleKind, WorkspaceApplication> = {
  designer: {
    role: 'designer',
    id: 'designer-default',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    status: 'pending',
    data: {
      brandName: 'Dark Nights',
      contactName: 'Design Team',
      email: 'designer@example.com',
      phone: '+91 90000 00000',
      city: 'Mumbai',
      categoryFocus: 'Evening Wear',
      about: 'Contemporary clothing collections with editorial styling.',
    },
  },
  affiliate: {
    role: 'affiliate',
    id: 'affiliate-default',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    status: 'pending',
    data: {
      fullName: 'Creator Name',
      email: 'affiliate@example.com',
      phone: '+91 90000 00001',
      city: 'Delhi',
      niche: 'Fashion and lifestyle curation',
      about: 'Builds outfit edits and recommendation bundles.',
    },
  },
};

const DEFAULT_ITEMS: Record<RoleKind, WorkspaceItem[]> = {
  designer: [
    {
      id: 'designer-item-1',
      title: 'Silk Wrap Dress',
      category: 'Dresses',
      status: 'published',
      image: '/legacy-hero/main%20pose.png',
      price: '₹3,499',
      subtitle: 'Soft satin silhouette',
      sources: ['Myntra'],
      details: ['SKU: DW-001', 'Short title: Wrap Dress'],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'designer-item-2',
      title: 'Structured Blazer',
      category: 'Outerwear',
      status: 'pending',
      image: '/legacy-hero/skirt.jpg',
      price: '₹4,299',
      subtitle: 'Tailored everyday layer',
      sources: ['Amazon'],
      details: ['SKU: DZ-002', 'Short title: City Blazer'],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ],
  affiliate: [
    {
      id: 'affiliate-bundle-1',
      title: 'Dark Luxe Night Out',
      category: 'Evening',
      status: 'published',
      image: '/legacy-hero/main%20pose.png',
      price: '₹4,999',
      subtitle: 'Complete look bundle',
      sources: ['Myntra', 'Amazon'],
      details: ['Bodycon Dress', 'Strappy Heels', 'Choker'],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'affiliate-bundle-2',
      title: 'Board Room Chic',
      category: 'Office Wear',
      status: 'pending',
      image: '/legacy-hero/shoe.jpg',
      price: '₹6,299',
      subtitle: 'Work-ready edit',
      sources: ['Flipkart', 'Ajio'],
      details: ['Tailored Blazer', 'Pumps', 'Leather Satchel'],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ],
};

function getStorageKey(kind: keyof typeof STORAGE_KEYS, role: RoleKind) {
  return STORAGE_KEYS[kind][role];
}

function readStorage<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') {
    return fallback;
  }

  try {
    const value = window.localStorage.getItem(key);
    if (!value) {
      return fallback;
    }

    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

function writeStorage<T>(key: string, value: T) {
  if (typeof window === 'undefined') {
    return;
  }

  window.localStorage.setItem(key, JSON.stringify(value));
}

export function getDefaultApplication(role: RoleKind) {
  return DEFAULT_APPLICATIONS[role];
}

export function getDefaultItems(role: RoleKind) {
  return DEFAULT_ITEMS[role];
}

export function readApplication(role: RoleKind) {
  return readStorage<WorkspaceApplication | null>(getStorageKey('application', role), null);
}

export function saveApplication(role: RoleKind, data: Record<string, string>) {
  const now = new Date().toISOString();
  const application: WorkspaceApplication = {
    role,
    id: `${role}-${Date.now()}`,
    createdAt: now,
    updatedAt: now,
    status: 'pending',
    data,
  };

  writeStorage(getStorageKey('application', role), application);
  return application;
}

export function readItems(role: RoleKind) {
  return readStorage<WorkspaceItem[]>(getStorageKey('items', role), getDefaultItems(role));
}

export function saveItems(role: RoleKind, items: WorkspaceItem[]) {
  writeStorage(getStorageKey('items', role), items);
}

export function createItemId(role: RoleKind) {
  return `${role}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function fileToDataUrl(file: File) {
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export function downloadTemplate(role: RoleKind, type: 'application' | 'listing') {
  const templateMap = {
    application: {
      designer: {
        fileName: 'designer-application-template.xlsx',
        sheetName: 'Designer Application',
        rows: [
          {
            brandName: '',
            contactName: '',
            email: '',
            phone: '',
            city: '',
            categoryFocus: '',
            about: '',
          },
        ],
      },
      affiliate: {
        fileName: 'affiliate-application-template.xlsx',
        sheetName: 'Affiliate Application',
        rows: [
          {
            fullName: '',
            email: '',
            phone: '',
            city: '',
            niche: '',
            about: '',
          },
        ],
      },
    },
    listing: {
      designer: {
        fileName: 'designer-product-template.xlsx',
        sheetName: 'Designer Products',
        rows: [
          {
            sku: '',
            title: '',
            shortTitle: '',
            category: '',
            price: '',
            image: '',
            subtitle: '',
            sources: '',
            status: '',
          },
        ],
      },
      affiliate: {
        fileName: 'affiliate-bundle-template.xlsx',
        sheetName: 'Affiliate Bundles',
        rows: [
          {
            bundleName: '',
            category: '',
            coverImage: '',
            item1: '',
            item2: '',
            item3: '',
            sources: '',
            price: '',
            status: '',
          },
        ],
      },
    },
  } as const;

  const template = templateMap[type][role];
  const worksheet = utils.json_to_sheet([...template.rows]);
  const workbook = utils.book_new();
  utils.book_append_sheet(workbook, worksheet, template.sheetName);
  writeFile(workbook, template.fileName);
}
