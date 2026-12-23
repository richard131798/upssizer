import type { McpToolDef } from '@mf/core/functions/api/_mcp';
import {
  calculateUpsSize,
  calculateBatteryRuntime,
  convertVaWatts,
  calculateNasUpsRuntime,
  type WaveformNeed,
} from './sizing-engine';

export const SITE_MCP_QUERIES: string[] = [
  'UPS battery backup VA and Watts size calculator with 25% headroom',
  'UPS battery runtime calculator Wh and Ah to minutes using Peukert curve',
  'VA to Watts and Amps converter with power factor selector',
  'NAS and fiber router UPS backup runtime calculator for graceful shutdown',
  'Pure sine wave vs simulated sine wave UPS for Active-PFC power supplies',
];

export const SITE_MCP_TOOLS: McpToolDef[] = [
  {
    name: 'calculate_ups_size',
    description:
      'Calculate recommended UPS VA tier (600 to 3000 VA), minimum Watts with 25% headroom, required battery Wh using 0.85 inverter efficiency and Peukert k=1.15, estimated runtime minutes, Active-PFC Pure Sine Wave requirement, and 3-year SLA replacement cost.',
    inputSchema: {
      type: 'object',
      properties: {
        loadWatts: { type: 'number', description: 'Total continuous AC load in Watts (10 to 5000).' },
        powerFactor: { type: 'number', description: 'Load power factor (0.5 to 1.0, default 0.7).' },
        targetMinutes: { type: 'number', description: 'Desired backup runtime in minutes (1 to 240, default 15).' },
        waveformNeed: {
          type: 'string',
          enum: ['pure_sine', 'simulated_ok', 'active_pfc', 'nas_server'],
          description: 'Equipment waveform sensitivity.',
        },
        voltageV: { type: 'number', description: 'Mains voltage in Volts (100, 120, or 230; default 120).' },
      },
      required: ['loadWatts'],
    },
    handler: async (args: Record<string, unknown>) => {
      return calculateUpsSize({
        loadWatts: Number(args.loadWatts),
        powerFactor: args.powerFactor !== undefined ? Number(args.powerFactor) : 0.7,
        targetMinutes: args.targetMinutes !== undefined ? Number(args.targetMinutes) : 15,
        waveformNeed: String(args.waveformNeed || 'pure_sine') as WaveformNeed,
        voltageV: args.voltageV !== undefined ? Number(args.voltageV) : 120,
      });
    },
  },
  {
    name: 'calculate_ups_runtime',
    description:
      'Calculate realistic UPS backup runtime in minutes from battery Watt-hours (Wh) and AC load Watts using DC-to-AC inverter efficiency (default 0.85) and Peukert nonlinear discharge (SLA k=1.15 vs LiFePO4 k=1.05).',
    inputSchema: {
      type: 'object',
      properties: {
        batteryWh: { type: 'number', description: 'Nominal battery capacity in Watt-hours (e.g. 84, 108, 216, 432).' },
        loadWatts: { type: 'number', description: 'AC load draw in Watts (5 to 10000).' },
        inverterEff: { type: 'number', description: 'Inverter efficiency (0.65 to 0.98, default 0.85).' },
      },
      required: ['batteryWh', 'loadWatts'],
    },
    handler: async (args: Record<string, unknown>) => {
      return calculateBatteryRuntime(
        Number(args.batteryWh),
        Number(args.loadWatts),
        args.inverterEff !== undefined ? Number(args.inverterEff) : 0.85
      );
    },
  },
  {
    name: 'convert_va_to_watts',
    description:
      'Convert between Volt-Amps (VA), real Watts (W), and line Amps at 100V, 120V, and 230V for a chosen power factor (0.5 to 1.0), returning the recommended UPS VA tier with 25% headroom.',
    inputSchema: {
      type: 'object',
      properties: {
        va: { type: 'number', description: 'Apparent power in Volt-Amps (omit or null when converting from Watts).' },
        watts: { type: 'number', description: 'Real power in Watts (omit or null when converting from VA).' },
        pf: { type: 'number', description: 'Power factor (0.5 to 1.0, default 0.7).' },
      },
    },
    handler: async (args: Record<string, unknown>) => {
      const va = args.va !== undefined && args.va !== null ? Number(args.va) : null;
      const watts = args.watts !== undefined && args.watts !== null ? Number(args.watts) : null;
      const pf = args.pf !== undefined ? Number(args.pf) : 0.7;
      return convertVaWatts(va, watts, pf);
    },
  },
  {
    name: 'calculate_nas_ups_spec',
    description:
      'Calculate home lab and NAS UPS runtime, peak HDD spin-up wattage, NUT safe shutdown trigger percentage, and recommended VA tier based on drive bay count, NAS idle watts, router/ONT watts, and battery Wh.',
    inputSchema: {
      type: 'object',
      properties: {
        bays: { type: 'number', description: 'Number of 3.5-inch HDD drive bays (1 to 16).' },
        nasIdleW: { type: 'number', description: 'Base NAS chassis idle wattage excluding active HDD draw (default 28).' },
        routerOntW: { type: 'number', description: 'Combined fiber ONT, router, and switch draw in Watts (default 22).' },
        batteryWh: { type: 'number', description: 'UPS nominal battery energy in Wh (default 144).' },
      },
      required: ['bays'],
    },
    handler: async (args: Record<string, unknown>) => {
      return calculateNasUpsRuntime(
        Number(args.bays),
        args.nasIdleW !== undefined ? Number(args.nasIdleW) : 28,
        args.routerOntW !== undefined ? Number(args.routerOntW) : 22,
        args.batteryWh !== undefined ? Number(args.batteryWh) : 144
      );
    },
  },
];
