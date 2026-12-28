import type { ThemeDeclaration } from '../../data-services/contracts/color';
import type { ThemeDef } from '../../engine/types/theme';

const initTheme = (colors: { primary: string; secondary: string; surface: string; ink: string; shape?: 'rounded-rectangle' | 'rounded-parallelogram' }): ThemeDef => ({
  palette: [colors.primary, colors.secondary],
  tokens: { primary: colors.primary, bg: colors.surface, bgAlt: colors.secondary, text: colors.ink, border: colors.primary, accent: colors.secondary },
  background: [{ id: 'init-atmosphere', kind: 'gradient', value: `linear-gradient(135deg, ${colors.surface} 0%, ${colors.secondary} 100%)`, opacity: 1, position: 'center', size: 'cover', repeat: 'no-repeat', blendMode: 'normal', attachment: 'fixed' }],
  backgroundVariants: [
    { id: 'new', layers: [{ id: 'init-atmosphere', kind: 'gradient', value: `linear-gradient(135deg, ${colors.surface} 0%, ${colors.secondary} 100%)`, opacity: 1, position: 'center', size: 'cover', repeat: 'no-repeat', blendMode: 'normal', attachment: 'fixed' }] },
    { id: 'active', layers: [{ id: 'init-atmosphere', kind: 'gradient', value: `linear-gradient(135deg, ${colors.surface} 0%, ${colors.primary} 100%)`, opacity: 1, position: 'center', size: 'cover', repeat: 'no-repeat', blendMode: 'normal', attachment: 'fixed' }] },
    { id: 'advanced', layers: [{ id: 'init-atmosphere', kind: 'gradient', value: `linear-gradient(135deg, ${colors.secondary} 0%, ${colors.primary} 100%)`, opacity: 1, position: 'center', size: 'cover', repeat: 'no-repeat', blendMode: 'normal', attachment: 'fixed' }] },
    { id: 'completed', layers: [{ id: 'init-atmosphere', kind: 'gradient', value: `linear-gradient(135deg, ${colors.primary} 0%, ${colors.secondary} 100%)`, opacity: 1, position: 'center', size: 'cover', repeat: 'no-repeat', blendMode: 'normal', attachment: 'fixed' }] },
    { id: 'warning', layers: [{ id: 'init-atmosphere', kind: 'gradient', value: `linear-gradient(135deg, ${colors.secondary} 0%, ${colors.surface} 100%)`, opacity: 1, position: 'center', size: 'cover', repeat: 'no-repeat', blendMode: 'normal', attachment: 'fixed' }] },
  ],
  presentation: {
    hosts: [
      {
        id: 'header.button', shape: colors.shape ?? 'rounded-rectangle',
        decoration: { color: colors.primary, width: 1, inset: 0, opacity: 0.82, style: 'solid' },
        layers: [{ id: 'init-header', kind: 'gradient', value: `linear-gradient(135deg, ${colors.primary}, ${colors.secondary})`, opacity: 0.94, position: 'center', size: 'cover', repeat: 'no-repeat', blendMode: 'normal', attachment: 'local' }],
        states: { active: { decoration: { color: colors.secondary, width: 2 }, layers: [{ id: 'init-header-active', kind: 'solid', value: colors.secondary, opacity: 0.98, position: 'center', size: 'cover', repeat: 'no-repeat', blendMode: 'normal', attachment: 'local' }] } },
      },
      {
        id: 'centerPanel.tab', shape: colors.shape ?? 'rounded-rectangle',
        decoration: { color: colors.primary, width: 1, inset: 0, opacity: 0.72, style: 'solid' },
        layers: [{ id: 'init-tab', kind: 'solid', value: colors.surface, opacity: 0.86, position: 'center', size: 'cover', repeat: 'no-repeat', blendMode: 'normal', attachment: 'local' }],
        states: { active: { layers: [{ id: 'init-tab-active', kind: 'solid', value: colors.primary, opacity: 0.92, position: 'center', size: 'cover', repeat: 'no-repeat', blendMode: 'normal', attachment: 'local' }] } },
      },
      ...(['leftPanel.tabs', 'centerPanel.tabs', 'rightPanel.tabs'] as const).map(id => ({
        id,
        shape: colors.shape ?? 'rounded-rectangle' as const,
        decoration: { color: colors.primary, width: 1, inset: 0, opacity: 0.62, style: 'solid' as const },
        layers: [{ id: `${id.replace('.', '-')}-background`, kind: 'solid' as const, value: colors.surface, opacity: 0.42, position: 'center', size: 'cover', repeat: 'no-repeat' as const, blendMode: 'normal' as const, attachment: 'local' as const }],
      })),
      {
        id: 'card.action', shape: colors.shape ?? 'rounded-rectangle',
        decoration: { color: colors.secondary, width: 1, inset: 0, opacity: 0.82, style: 'solid' },
        layers: [{ id: 'init-action', kind: 'solid', value: colors.primary, opacity: 0.9, position: 'center', size: 'cover', repeat: 'no-repeat', blendMode: 'normal', attachment: 'local' }],
        states: { disabled: { decoration: { color: colors.primary, opacity: 0.5 }, layers: [{ id: 'init-action-disabled', kind: 'solid', value: colors.surface, opacity: 0.46, position: 'center', size: 'cover', repeat: 'no-repeat', blendMode: 'normal', attachment: 'local' }] } },
      },
    ],
  },
});

const THEME_SHOWCASE_THEME: ThemeDef = {
  palette: ['#2563eb', '#06b6d4', '#8b5cf6'],
  tokens: {
    primary: '#2563eb',
    bg: '#dbeafe',
    bgAlt: '#ede9fe',
    panel: '#ffffff',
    text: '#172554',
    border: '#93c5fd',
    accent: '#8b5cf6',
  },
  background: [
    {
      id: 'theme-showcase-atmosphere',
      kind: 'gradient',
      value: 'linear-gradient(135deg, #dbeafe 0%, #cffafe 44%, #ede9fe 100%)',
      opacity: 1,
      position: 'center',
      size: 'cover',
      repeat: 'no-repeat',
      blendMode: 'normal',
      attachment: 'fixed',
    },
    {
      id: 'theme-showcase-glow',
      kind: 'gradient',
      value: 'radial-gradient(circle at 78% 18%, #ffffff 0%, transparent 46%)',
      opacity: 0.72,
      position: 'center',
      size: 'cover',
      repeat: 'no-repeat',
      blendMode: 'normal',
      attachment: 'fixed',
    },
  ],
  presentation: {
    hosts: [
      {
        id: 'header.button',
        shape: 'rounded-parallelogram',
        decoration: { color: '#8b5cf6', width: 1, inset: 0, opacity: 0.84, style: 'solid' },
        layers: [{ id: 'theme-showcase-header', kind: 'gradient', value: 'linear-gradient(135deg, #2563eb, #8b5cf6)', opacity: 0.96, position: 'center', size: 'cover', repeat: 'no-repeat', blendMode: 'normal', attachment: 'local' }],
        states: {
          active: {
            decoration: { color: '#06b6d4', width: 2 },
            layers: [{ id: 'theme-showcase-header-active', kind: 'solid', value: '#06b6d4', opacity: 0.98, position: 'center', size: 'cover', repeat: 'no-repeat', blendMode: 'normal', attachment: 'local' }],
          },
        },
      },
    ],
  },
};

/** Independent authored theme definitions. Entity modules refer only to these IDs. */
export const baseThemes: ThemeDeclaration[] = [
  { id: 'base:theme:init-schale_office', theme: initTheme({ primary: '#3b82f6', secondary: '#93c5fd', surface: '#eff6ff', ink: '#102a56', shape: 'rounded-parallelogram' }) },
  { id: 'base:theme:init-millennium', theme: initTheme({ primary: '#4f46e5', secondary: '#22d3ee', surface: '#eef2ff', ink: '#172554', shape: 'rounded-parallelogram' }) },
  { id: 'base:theme:init-abydos', theme: initTheme({ primary: '#d97706', secondary: '#facc15', surface: '#fffbeb', ink: '#422006' }) },
  { id: 'base:theme:init-trinity', theme: initTheme({ primary: '#be185d', secondary: '#f9a8d4', surface: '#fff1f2', ink: '#4a1028' }) },
  { id: 'base:theme:init-gehenna', theme: initTheme({ primary: '#dc2626', secondary: '#fb923c', surface: '#fff7ed', ink: '#431407', shape: 'rounded-parallelogram' }) },
  { id: 'base:theme:init-theme_showcase', theme: THEME_SHOWCASE_THEME },
  {
    "id": "base:theme:area-abydos_campus",
    "theme": {
      "colorGroupId": "base:colorgroup:abydos-sand"
    }
  },
  {
    "id": "base:theme:area-abydos_embankment",
    "theme": {
      "colorGroupId": "base:colorgroup:abydos-sand"
    }
  },
  {
    "id": "base:theme:area-abydos_pool",
    "theme": {
      "colorGroupId": "base:colorgroup:abydos-sand",
      "tokens": {
        "playerBubble": "#3ec6e0"
      }
    }
  },
  {
    "id": "base:theme:area-gehenna_council",
    "theme": {
      "colorGroupId": "base:colorgroup:crimson"
    }
  },
  {
    "id": "base:theme:area-millennium_lab",
    "theme": {
      "colorGroupId": "base:colorgroup:indigo"
    }
  },
  {
    "id": "base:theme:area-schale_main",
    "theme": {
      "colorGroupId": "base:colorgroup:schale-solid",
      "background": [
        {
          "id": "scene",
          "kind": "image",
          "value": "base:background(pic):hoshino",
          "opacity": 0.38,
          "position": "72% 50%",
          "size": "auto 92%",
          "blendMode": "normal"
        },
        {
          "id": "triangles-back",
          "kind": "image",
          "value": "base:overlay(pic):triangles",
          "opacity": 0.68,
          "position": "8% 8%",
          "size": "42rem",
          "blendMode": "screen"
        },
        {
          "id": "triangles-front",
          "kind": "image",
          "value": "base:overlay(pic):triangles",
          "opacity": 0.42,
          "position": "86% 78%",
          "size": "32rem",
          "blendMode": "multiply"
        }
      ],
      "presentation": {
        "panels": [
          {
            "region": "leftPanel",
            "opacity": 0.92,
            "header": {
              "icon": "◈",
              "eyebrow": "OPERATIONS",
              "accent": "var(--theme-node-primary)"
            }
          },
          {
            "region": "centerPanel",
            "opacity": 0.86,
            "header": {
              "icon": "◉",
              "eyebrow": "THEME LITE",
              "accent": "var(--theme-node-accent)"
            }
          },
          {
            "region": "rightPanel",
            "opacity": 0.92,
            "emptyState": {
              "icon": "◇",
              "title": "等待演出",
              "description": "启动主线后观察临时主题覆盖。"
            }
          }
        ],
        "hosts": [
          {
            "id": "left.panel",
            "parent": "leftPanel",
            "shape": "rounded-parallelogram",
            "decoration": {
              "color": "#3b9eff",
              "width": 1,
              "opacity": 0.72,
              "style": "solid"
            },
            "textColorMode": "auto"
          },
          {
            "id": "center.chat",
            "parent": "centerPanel",
            "shape": "rounded-rectangle",
            "cornerRadius": 12,
            "decoration": {
              "color": "#8b5cf6",
              "width": 1,
              "inset": 2,
              "opacity": 0.6,
              "style": "dashed"
            },
            "textColorMode": "auto",
            "states": {
              "active": {
                "textColorMode": "light",
                "decoration": {
                  "color": "#22d3ee",
                  "width": 2
                }
              },
              "disabled": {
                "textColorMode": "dark",
                "decoration": {
                  "opacity": 0.3
                }
              }
            }
          },
          {
            "id": "right.panel",
            "parent": "rightPanel",
            "shape": "rounded-rectangle",
            "cornerRadius": 10,
            "decoration": {
              "color": "#38bdf8",
              "width": 1,
              "opacity": 0.68,
              "style": "dotted"
            },
            "textColorMode": "auto"
          },
          {
            "id": "footer.send",
            "parent": "footer",
            "shape": "rounded-parallelogram",
            "cornerRadius": 6,
            "skewXDeg": -6,
            "textColorMode": "auto",
            "states": {
              "active": {
                "layers": [
                  {
                    "id": "send-active",
                    "kind": "solid",
                    "value": "#3b9eff",
                    "opacity": 0.9
                  }
                ]
              },
              "inactive": {
                "layers": [
                  {
                    "id": "send-inactive",
                    "kind": "solid",
                    "value": "#94a3b8",
                    "opacity": 0.5
                  }
                ]
              }
            }
          },
          {
            "id": "modal.choice",
            "parent": "modal",
            "shape": "rounded-rectangle",
            "cornerRadius": 14,
            "decoration": {
              "color": "#f59e0b",
              "width": 2,
              "opacity": 0.7,
              "style": "solid"
            },
            "textColorMode": "auto"
          }
        ],
        "components": [
          {
            "id": "center-triangle-decoration",
            "parent": "centerPanel",
            "asset": "base:overlay(pic):triangles",
            "anchor": "top-left",
            "offset": {
              "x": 3,
              "y": 3,
              "unit": "percent"
            },
            "size": {
              "width": 38,
              "unit": "percent"
            },
            "fit": "contain"
          }
        ]
      }
    }
  },
  {
    "id": "base:theme:area-schale_rooftop",
    "theme": {
      "colorGroupId": "base:colorgroup:amber"
    }
  },
  {
    "id": "base:theme:area-theme_showcase",
    "theme": {
      "background": [
        {
          "id": "theme-showcase-triangles",
          "kind": "image",
          "value": "base:overlay(pic):ba_triangles_svg",
          "opacity": 1,
          "position": "center",
          "size": "cover",
          "repeat": "no-repeat",
          "blendMode": "normal",
          "attachment": "fixed"
        }
      ]
    }
  },
  {
    "id": "base:theme:area-trinity_cathedral",
    "theme": {
      "colorGroupId": "base:colorgroup:amber"
    }
  },
  {
    "id": "base:theme:shop-abydos-cafe",
    "theme": {
      "tokens": {
        "primary": "#d97706",
        "accent": "#facc15",
        "panel": "#fff8e7"
      }
    }
  },
  {
    "id": "base:theme:variant-yuuka",
    "theme": {
      "colorGroupId": "base:colorgroup:violet",
      "tokens": {
        "primary": "#8b5cf6"
      }
    }
  },
];
