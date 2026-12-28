import { extra } from '../../../engine/extra/index';
import { enhancement } from '../def-factory/index';
import type { EnhancementDef } from '../../../data-services/contracts/enhancement';
import { affectorBundle, and, cond, or } from '../../../engine/types/index';

const CREDIT = Resource.Credit;
const PYROXENE = Resource.Pyroxene;

export const baseEnhancements: EnhancementDef[] = [
  enhancement('base:enhancement:credit_system').attachArea('base:area:schale_main').name('财政系统升级').desc('全局信用点产出 ×1.5。').tags(['core']).affectors(affectorBundle().entry().modEntity('spot', '*', 'mul', 1.5).build()).cost(CREDIT, 200).build(),
  enhancement('base:enhancement:office_layout').attachArea('base:area:schale_main').name('办公室动线优化').desc('office 标签 Spot 产出 ×1.25。').tags(['core']).affectors(affectorBundle().entry().modTag(['office'], 'mul', 1.25).build()).cost(CREDIT, 150).build(),
  enhancement('base:enhancement:field_logistics').attachSpot('base:spot:field_work').name('野外后勤协议').desc('field / combat / tactical 标签 Spot 产出 ×1.35；并为其注入「停放本轮」外源功能。').tags(['field'], ['field', 'logistics']).affectors(affectorBundle().entry().modTag(['field'], 'mul', 1.35).modTag(['combat'], 'mul', 1.35).modTag(['tactical'], 'mul', 1.35).build()).cost(CREDIT, 200).addsFunctionality({ id: 'restart', kind: 'parkInit' }).build(),
  enhancement('base:enhancement:combat_drone').attachSpot('base:spot:tactical_desk').name('战斗无人机').desc('combat 标签 Spot 产出 ×1.35。').tags(['combat'], ['combat', 'tech']).affectors(affectorBundle().entry().modTag(['combat'], 'mul', 1.35).build()).cost(CREDIT, 200).build(),
  enhancement('base:enhancement:field_medicine').attachSpot('base:spot:field_work').name('战地医疗').desc('活化（医疗）加成，医疗站恢复量提升。').tags(['field'], ['field', 'medical']).cost(CREDIT, 180).build(),
  enhancement('base:enhancement:intel_network').attachSpot('base:spot:comms_terminal').name('情报网络').desc('情报处理效率提升。').tags(['intel'], ['intel', 'network']).cost(CREDIT, 160).build(),
  enhancement('base:enhancement:training_program').attachSpot('base:spot:tactical_desk').name('训练计划').desc('人员效率提升。').tags(['core']).cost(CREDIT, 120).build(),
  enhancement('base:enhancement:medical_station').attachSpot('base:spot:field_work').name('医疗站扩建').desc('医疗站产能提升。').tags(['field'], ['field', 'medical']).cost(CREDIT, 180).build(),
  enhancement('base:enhancement:rapid_deployment').attachSpot('base:spot:field_work').name('快速部署').desc('部署速度提升。').tags(['field']).cost(CREDIT, 140).build(),
  enhancement('base:enhancement:area_hub').attachArea('base:area:schale_main').name('区域枢纽').desc('区域中转效率提升。').tags(['area']).cost(CREDIT, 220).build(),
  enhancement('base:enhancement:research_grant').attachArea('base:area:schale_library').name('研究拨款').desc('全局产出 ×1.4（研究加成）。').tags(['core']).affectors(affectorBundle().entry().modEntity('spot', '*', 'mul', 1.4).build()).cost(CREDIT, 260).build(),
  enhancement('base:enhancement:investment_fund').attachArea('base:area:schale_main').name('投资基金').desc('全局产出 ×1.3（资金杠杆）。').tags(['core']).affectors(affectorBundle().entry().modEntity('spot', '*', 'mul', 1.3).build()).cost(CREDIT, 240).build(),
  enhancement('base:enhancement:pyroxene_rush').attachArea('base:area:schale_main').name('燧石速采').desc('全局燧石产出 ×1.8；并额外 +1 燧石/分钟。').tags(['field']).affectors(affectorBundle().extra(extra.dict({ desc: extra.str('青辉石提纯回路：每 tick +2500 青辉石'), tier: extra.int(0) })).entry().flow(Resource.Pyroxene, 2500).build(), affectorBundle().entry().modEntity('spot', '*', 'mul', 1.8).build()).cost(PYROXENE, 20).build(),
  enhancement('base:enhancement:tactical_command').attachSpot('base:spot:tactical_desk').name('战术指挥').desc('tactical 标签 Spot 产出 ×1.3。').tags(['tactical'], ['tactical', 'command']).affectors(affectorBundle().entry().modTag(['tactical'], 'mul', 1.3).build()).cost(CREDIT, 200).build(),
  enhancement('base:enhancement:supply_chain').attachArea('base:area:schale_hangar').name('供应链优化').desc('全局产出 ×1.6（后勤加成）。').tags(['core']).affectors(affectorBundle().entry().modEntity('spot', '*', 'mul', 1.6).build()).cost(CREDIT, 300).build(),
  enhancement('base:enhancement:energy_supply').attachArea('base:area:schale_hangar').name('能源供给').desc('全局产出 ×1.25；并额外 +1 信用点/分钟。').tags(['core']).affectors(affectorBundle().extra(extra.dict({ desc: extra.str('能量饮料：每次点击 +1 信用点'), tier: extra.int(1) })).entry().flow(Resource.Credit, 1).build(), affectorBundle().entry().modEntity('spot', '*', 'mul', 1.25).build()).cost(CREDIT, 150).build(),
  enhancement('base:enhancement:sanctuary_field').attachArea('base:area:schale_rooftop').name('庇护所协议').desc('全局产出 ×1.5（庇护所加成）。').tags(['core']).affectors(affectorBundle().entry().modEntity('spot', '*', 'mul', 1.5).build()).cost(CREDIT, 280).build(),
  enhancement('base:enhancement:test_pyroxene_cheat').attachArea('base:area:schale_main').name('代号：燧石·改').desc('每 tick +2500 青辉石（测试专用）。').tags(['core']).affectors(affectorBundle().extra(extra.dict({ desc: extra.str('青辉石提纯回路：每 tick +2500 青辉石'), tier: extra.int(0) })).entry().flow(Resource.Pyroxene, 2500).build()).build(),
  enhancement('base:enhancement:schale_night_mode')
    .name('夏莱夜间照明')
    .desc('获得后，将夏莱主厅的默认主题切换为墨蓝夜间配色。')
    .tags(['theme'])
    .attachArea('base:area:schale_main')
    .effects({
      op: 'setTheme',
      target: '',
      value: {
        scope: 'area',
        entityKey: 'area:base:area:schale_main',
        colorGroupId: 'base:colorgroup:ink',
      },
    })
    .autoApply()
    .cost(CREDIT, 240)
    .irreversible()
    .build(),
];

export const baseGlobalEnhancements: EnhancementDef[] = [
  enhancement('base:enhancement:user-theme-editor').name('主题编辑权限').desc('开放用户自定主题编辑服务。').tags(['core']).attachGlobal().affectors(affectorBundle().serviceCapability('user-theme.editor').entry().build()).build(),
  enhancement('base:enhancement:foundation').name('全能基建').desc('全局信用点产出 ×2.0（基建奠基）。').tags(['core']).attachGlobal().affectors(affectorBundle().graphCapability('base:graph:foundation', 'init:base:init:millennium').entry().modEntity('spot', '*', 'mul', 2).build()).cost(PYROXENE, 50).build(),
  enhancement('base:enhancement:unified_logistics').name('全域物流').desc('每 tick 额外 +1 信用点（全域物流）。').tags(['core'], ['logistics']).attachGlobal().affectors(affectorBundle().entry().flow(Resource.Credit, 1).build()).cost(CREDIT, 500).build(),
  enhancement('base:enhancement:eternal_contract').name('永恒契约').desc('全局产出 ×1.5（不可撤回）。').tags(['core']).attachGlobal().irreversible().affectors(affectorBundle().entry().modEntity('spot', '*', 'mul', 1.5).build()).cost(PYROXENE, 150).build(),
  enhancement('base:enhancement:hangar_dispatch_protocol')
    .name('机库调度协议')
    .desc('为夏莱机库建立跨区域出勤调度。')
    .tags(['logistics'], ['logistics', 'vehicle'])
    .attachArea('base:area:schale_hangar')
    .reveal('existence', or(
      and(
        cond('spotLevel', 'base:spot:hangar_dispatch_deck', '>=', 1),
        cond('stat', '$CurrentRunInflowAmount base:resource:credit', '>=', 1200),
      ),
      and(
        cond('hasEnh', 'base:enhancement:supply_chain', '==', 1),
        cond('hasReadStory', 'base:story:schale_flow_show', '==', 1),
      ),
    ))
    .reveal('unlock', and(
      cond('countTags', 'vehicle', '>=', 2),
      or(
        cond('resource', CREDIT, '>=', 800),
        cond('hasEnh', 'base:enhancement:area_hub', '==', 1),
      ),
    ))
    .cost(CREDIT, 420).build(),
  enhancement('base:enhancement:hangar_safety_grid')
    .name('机库安全网')
    .desc('将维护、情报与战术系统接入同一套出勤安全协议。')
    .tags(['vehicle', 'tech'], ['tactical', 'defense'])
    .attachArea('base:area:schale_hangar')
    .reveal('existence', and(
      cond('spotLevel', 'base:spot:hangar_maintenance_bay', '>=', 1),
      or(
        and(
          cond('hasEnh', 'base:enhancement:combat_drone', '==', 1),
          cond('hasEnh', 'base:enhancement:intel_network', '==', 1),
        ),
        and(
          cond('hasReadStory', 'base:story:schale_welcome', '==', 1),
          cond('stat', '$GlobalInflowAmount base:resource:credit', '>=', 3000),
        ),
      ),
    ))
    .reveal('unlock', and(
      cond('countTags', 'tech', '>=', 2),
      cond('countTags', 'tactical', '>=', 1),
      or(
        cond('spotLevel', 'base:spot:hangar_command_link', '>=', 1),
        cond('hasEnh', 'base:enhancement:tactical_command', '==', 1),
      ),
    ))
    .cost(CREDIT, 650).build(),
];
import { Resource } from '../../types/ids';
