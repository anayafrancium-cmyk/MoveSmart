import bcrypt from 'bcryptjs';
import { pool } from '../pool.js';
import { logger } from '../../utils/logger.js';

interface ModeSeed {
  code: string;
  name: string;
  description: string;
  color_hex: string;
  is_public_transport: boolean;
}

interface StopSeed {
  code: string;
  name: string;
  area: string;
  latitude: number;
  longitude: number;
  stop_type: 'metro_station' | 'metrobus_station' | 'bus_stop' | 'hub' | 'landmark';
  description: string;
  lighting_info: string;
  accessibility_info: string;
}

interface ConnectionSeed {
  connection_code: string;
  from_code: string;
  to_code: string;
  mode_code: string;
  route_label: string;
  fare_pkr: number;
  travel_duration_minutes: number;
  waiting_duration_minutes: number;
  transfer_duration_minutes: number;
  distance_km: number;
}

export const TRANSPORT_MODES: ModeSeed[] = [
  {
    code: 'walking',
    name: 'Walking',
    description: 'Pedestrian transfer or short last-mile walk between nearby stops.',
    color_hex: '#64748b',
    is_public_transport: false,
  },
  {
    code: 'orange_line',
    name: 'Orange Line Metro Train',
    description: 'Lahore Orange Line elevated/underground rapid rail corridor (demonstration schedule).',
    color_hex: '#ea580c',
    is_public_transport: true,
  },
  {
    code: 'metrobus',
    name: 'Metrobus (BRT)',
    description: 'Dedicated-lane Lahore Metrobus corridor connecting Gajjumatta to Shahdara (demonstration schedule).',
    color_hex: '#dc2626',
    is_public_transport: true,
  },
  {
    code: 'electric_bus',
    name: 'Electric Bus',
    description: 'Low-emission urban electric transit service along major arterial roads (demonstration data).',
    color_hex: '#0d9488',
    is_public_transport: true,
  },
  {
    code: 'feeder_bus',
    name: 'Feeder Bus',
    description: 'Feeder shuttle routes connecting neighbourhoods and universities to Metrobus/Orange Line hubs.',
    color_hex: '#2563eb',
    is_public_transport: true,
  },
  {
    code: 'local_bus',
    name: 'Local & Conventional Bus',
    description: 'Conventional wagon/bus corridors offering low-cost point-to-point coverage (demonstration estimates).',
    color_hex: '#d97706',
    is_public_transport: true,
  },
];

export const TRANSPORT_STOPS: StopSeed[] = [
  {
    code: 'stop_liberty_market',
    name: 'Liberty Market',
    area: 'Gulberg III',
    latitude: 31.5112,
    longitude: 74.3426,
    stop_type: 'hub',
    description: 'Major commercial hub in Gulberg III served by feeder and local bus corridors.',
    lighting_info: 'Main roundabout commercial lighting present (unverified)',
    accessibility_info: 'Unavailable — kerbside boarding varies by stop location',
  },
  {
    code: 'stop_gulberg_main_blvd',
    name: 'Gulberg Main Boulevard',
    area: 'Gulberg II',
    latitude: 31.5204,
    longitude: 74.3487,
    stop_type: 'bus_stop',
    description: 'Central Gulberg corridor near Main Market and Siddiq Trade Centre.',
    lighting_info: 'Arterial road street lighting present (unverified)',
    accessibility_info: 'Unavailable',
  },
  {
    code: 'stop_kalma_chowk',
    name: 'Kalma Chowk Station',
    area: 'Model Town / Gulberg',
    latitude: 31.5038,
    longitude: 74.3315,
    stop_type: 'metrobus_station',
    description: 'Major Metrobus interchange connecting Ferozepur Road with Gulberg and Garden Town.',
    lighting_info: 'Station platform lighting present (demonstration note)',
    accessibility_info: 'Pedestrian bridge & ramp reported (unverified)',
  },
  {
    code: 'stop_canal_metrobus',
    name: 'Canal Station (Metrobus)',
    area: 'Muslim Town / Canal Bank',
    latitude: 31.5169,
    longitude: 74.3249,
    stop_type: 'metrobus_station',
    description: 'Ferozepur Road Metrobus station adjacent to Canal Bank Road and feeder transfers.',
    lighting_info: 'Station platform lighting present (demonstration note)',
    accessibility_info: 'Escalator/ramp availability unverified',
  },
  {
    code: 'stop_ichhra',
    name: 'Ichhra Station',
    area: 'Ichhra / Ferozepur Road',
    latitude: 31.5311,
    longitude: 74.3204,
    stop_type: 'metrobus_station',
    description: 'Busy Metrobus stop on Ferozepur Road near Ichhra Bazaar.',
    lighting_info: 'Station & market lighting present (unverified)',
    accessibility_info: 'Unavailable',
  },
  {
    code: 'stop_pu_new_campus',
    name: 'PU New Campus (Quaid-e-Azam Campus)',
    area: 'Canal Bank / New Campus',
    latitude: 31.4988,
    longitude: 74.2966,
    stop_type: 'hub',
    description: 'University of the Punjab New Campus main transit gate along Canal Bank Road.',
    lighting_info: 'Campus gate lighting present (unverified)',
    accessibility_info: 'Unavailable',
  },
  {
    code: 'stop_model_town',
    name: 'Model Town Station',
    area: 'Model Town',
    latitude: 31.4847,
    longitude: 74.3278,
    stop_type: 'metrobus_station',
    description: 'Metrobus station on Ferozepur Road serving Model Town and Naseerabad.',
    lighting_info: 'Station lighting present (demonstration note)',
    accessibility_info: 'Unavailable',
  },
  {
    code: 'stop_emporium_johar',
    name: 'Emporium Mall / Johar Town',
    area: 'Johar Town',
    latitude: 31.4673,
    longitude: 74.2659,
    stop_type: 'bus_stop',
    description: 'Johar Town transit node near Expo Centre and Emporium Mall.',
    lighting_info: 'Commercial frontage lighting present (unverified)',
    accessibility_info: 'Unavailable',
  },
  {
    code: 'stop_thokar_niaz_baig',
    name: 'Thokar Niaz Baig',
    area: 'Thokar / Multan Road',
    latitude: 31.4914,
    longitude: 74.2392,
    stop_type: 'metro_station',
    description: 'Major western interchange linking Orange Line Metro Train, Canal buses, and intercity coaches.',
    lighting_info: 'Elevated station lighting present (demonstration note)',
    accessibility_info: 'Station elevator/escalator noted (unverified)',
  },
  {
    code: 'stop_ali_town',
    name: 'Ali Town Terminal',
    area: 'Raiwind Road / Ali Town',
    latitude: 31.4628,
    longitude: 74.2286,
    stop_type: 'metro_station',
    description: 'Southern terminus of the Orange Line Metro Train.',
    lighting_info: 'Terminal lighting present (demonstration note)',
    accessibility_info: 'Station elevator/escalator noted (unverified)',
  },
  {
    code: 'stop_chauburji',
    name: 'Chauburji Station',
    area: 'Chauburji / Multan Road',
    latitude: 31.5523,
    longitude: 74.3036,
    stop_type: 'metro_station',
    description: 'Orange Line station near Chauburji Chowk with connections toward MAO College and Mall Road.',
    lighting_info: 'Station lighting present (demonstration note)',
    accessibility_info: 'Station elevator/escalator noted (unverified)',
  },
  {
    code: 'stop_mao_college',
    name: 'MAO College Station',
    area: 'Lower Mall / Sanatan Nagar',
    latitude: 31.5637,
    longitude: 74.3075,
    stop_type: 'metrobus_station',
    description: 'Metrobus interchange near MAO College, within walking distance of Anarkali & Chauburji.',
    lighting_info: 'Station lighting present (demonstration note)',
    accessibility_info: 'Unavailable',
  },
  {
    code: 'stop_anarkali',
    name: 'Anarkali Station',
    area: 'Anarkali / Mall Road',
    latitude: 31.5692,
    longitude: 74.3136,
    stop_type: 'metro_station',
    description: 'Central underground Orange Line station near Anarkali Bazaar and Old Campus.',
    lighting_info: 'Underground concourse lighting present (demonstration note)',
    accessibility_info: 'Station lift/escalator noted (unverified)',
  },
  {
    code: 'stop_lakshmi_chowk',
    name: 'Lakshmi Chowk Station',
    area: 'Lakshmi / McLeod Road',
    latitude: 31.5681,
    longitude: 74.3238,
    stop_type: 'metro_station',
    description: 'Orange Line station at Lakshmi Chowk.',
    lighting_info: 'Station lighting present (demonstration note)',
    accessibility_info: 'Station lift/escalator noted (unverified)',
  },
  {
    code: 'stop_railway_station',
    name: 'Lahore Junction Railway Station',
    area: 'Naulakha / Railway Road',
    latitude: 31.5762,
    longitude: 74.3347,
    stop_type: 'metro_station',
    description: 'Major rail and bus hub serving Lahore Junction Railway Station.',
    lighting_info: 'Station plaza lighting present (unverified)',
    accessibility_info: 'Station lift/escalator noted (unverified)',
  },
  {
    code: 'stop_mall_regal',
    name: 'Mall Road / Regal Chowk',
    area: 'Charing Cross / Mall Road',
    latitude: 31.5594,
    longitude: 74.3234,
    stop_type: 'bus_stop',
    description: 'Historic Mall Road commercial & civic corridor stop.',
    lighting_info: 'Main avenue lighting present (unverified)',
    accessibility_info: 'Unavailable',
  },
  {
    code: 'stop_dha_phase5',
    name: 'DHA Phase 5 / LUMS',
    area: 'DHA Phase 5',
    latitude: 31.4706,
    longitude: 74.4094,
    stop_type: 'hub',
    description: 'Eastern residential & university hub near LUMS and Ring Road access.',
    lighting_info: 'Main boulevard lighting present (unverified)',
    accessibility_info: 'Unavailable',
  },
  {
    code: 'stop_airport',
    name: 'Allama Iqbal International Airport',
    area: 'Cantt / Airport Road',
    latitude: 31.5216,
    longitude: 74.4036,
    stop_type: 'landmark',
    description: 'Airport terminal road transit pickup/drop-off stop.',
    lighting_info: 'Terminal approach lighting present (unverified)',
    accessibility_info: 'Terminal curb access available (unverified)',
  },
];

// Directed demonstration connections. Notice how pairs intentionally offer trade-offs:
// - Cheapest paths use local_bus / walking + feeder_bus
// - Fastest paths use orange_line / metrobus / electric_bus
// - Balanced paths combine reliable rapid transit + moderate fare/transfers
export const TRANSPORT_CONNECTIONS: ConnectionSeed[] = [
  // Liberty Market <-> Kalma Chowk / Gulberg / Canal
  {
    connection_code: 'conn_liberty_kalma_walk',
    from_code: 'stop_liberty_market',
    to_code: 'stop_kalma_chowk',
    mode_code: 'walking',
    route_label: 'Walk via Main Blvd to Kalma Chowk',
    fare_pkr: 0,
    travel_duration_minutes: 18,
    waiting_duration_minutes: 0,
    transfer_duration_minutes: 0,
    distance_km: 1.4,
  },
  {
    connection_code: 'conn_kalma_liberty_walk',
    from_code: 'stop_kalma_chowk',
    to_code: 'stop_liberty_market',
    mode_code: 'walking',
    route_label: 'Walk via Main Blvd to Liberty Market',
    fare_pkr: 0,
    travel_duration_minutes: 18,
    waiting_duration_minutes: 0,
    transfer_duration_minutes: 0,
    distance_km: 1.4,
  },
  {
    connection_code: 'conn_liberty_kalma_feeder',
    from_code: 'stop_liberty_market',
    to_code: 'stop_kalma_chowk',
    mode_code: 'feeder_bus',
    route_label: 'Feeder FR-12 (Demo)',
    fare_pkr: 30,
    travel_duration_minutes: 6,
    waiting_duration_minutes: 4,
    transfer_duration_minutes: 2,
    distance_km: 1.5,
  },
  {
    connection_code: 'conn_kalma_liberty_feeder',
    from_code: 'stop_kalma_chowk',
    to_code: 'stop_liberty_market',
    mode_code: 'feeder_bus',
    route_label: 'Feeder FR-12 (Demo)',
    fare_pkr: 30,
    travel_duration_minutes: 6,
    waiting_duration_minutes: 4,
    transfer_duration_minutes: 2,
    distance_km: 1.5,
  },
  {
    connection_code: 'conn_liberty_gulberg_walk',
    from_code: 'stop_liberty_market',
    to_code: 'stop_gulberg_main_blvd',
    mode_code: 'walking',
    route_label: 'Walk along Main Blvd Gulberg',
    fare_pkr: 0,
    travel_duration_minutes: 14,
    waiting_duration_minutes: 0,
    transfer_duration_minutes: 0,
    distance_km: 1.1,
  },
  {
    connection_code: 'conn_gulberg_liberty_walk',
    from_code: 'stop_gulberg_main_blvd',
    to_code: 'stop_liberty_market',
    mode_code: 'walking',
    route_label: 'Walk along Main Blvd Gulberg',
    fare_pkr: 0,
    travel_duration_minutes: 14,
    waiting_duration_minutes: 0,
    transfer_duration_minutes: 0,
    distance_km: 1.1,
  },
  {
    connection_code: 'conn_liberty_canal_local',
    from_code: 'stop_liberty_market',
    to_code: 'stop_canal_metrobus',
    mode_code: 'local_bus',
    route_label: 'Local Gulberg-Canal Shuttle (Demo)',
    fare_pkr: 25,
    travel_duration_minutes: 12,
    waiting_duration_minutes: 6,
    transfer_duration_minutes: 2,
    distance_km: 2.3,
  },
  {
    connection_code: 'conn_canal_liberty_local',
    from_code: 'stop_canal_metrobus',
    to_code: 'stop_liberty_market',
    mode_code: 'local_bus',
    route_label: 'Local Canal-Gulberg Shuttle (Demo)',
    fare_pkr: 25,
    travel_duration_minutes: 12,
    waiting_duration_minutes: 6,
    transfer_duration_minutes: 2,
    distance_km: 2.3,
  },
  {
    connection_code: 'conn_liberty_pu_electric',
    from_code: 'stop_liberty_market',
    to_code: 'stop_pu_new_campus',
    mode_code: 'electric_bus',
    route_label: 'Electric Route E-04 Direct (Demo)',
    fare_pkr: 85,
    travel_duration_minutes: 19,
    waiting_duration_minutes: 4,
    transfer_duration_minutes: 0,
    distance_km: 5.4,
  },
  {
    connection_code: 'conn_pu_liberty_electric',
    from_code: 'stop_pu_new_campus',
    to_code: 'stop_liberty_market',
    mode_code: 'electric_bus',
    route_label: 'Electric Route E-04 Direct (Demo)',
    fare_pkr: 85,
    travel_duration_minutes: 19,
    waiting_duration_minutes: 4,
    transfer_duration_minutes: 0,
    distance_km: 5.4,
  },

  // Metrobus Ferozepur Road Spine: Model Town <-> Kalma Chowk <-> Canal <-> Ichhra <-> MAO College
  {
    connection_code: 'conn_modeltown_kalma_metrobus',
    from_code: 'stop_model_town',
    to_code: 'stop_kalma_chowk',
    mode_code: 'metrobus',
    route_label: 'Metrobus Northbound (Demo)',
    fare_pkr: 30,
    travel_duration_minutes: 6,
    waiting_duration_minutes: 3,
    transfer_duration_minutes: 2,
    distance_km: 2.4,
  },
  {
    connection_code: 'conn_kalma_modeltown_metrobus',
    from_code: 'stop_kalma_chowk',
    to_code: 'stop_model_town',
    mode_code: 'metrobus',
    route_label: 'Metrobus Southbound (Demo)',
    fare_pkr: 30,
    travel_duration_minutes: 6,
    waiting_duration_minutes: 3,
    transfer_duration_minutes: 2,
    distance_km: 2.4,
  },
  {
    connection_code: 'conn_kalma_canal_metrobus',
    from_code: 'stop_kalma_chowk',
    to_code: 'stop_canal_metrobus',
    mode_code: 'metrobus',
    route_label: 'Metrobus Northbound (Demo)',
    fare_pkr: 30,
    travel_duration_minutes: 5,
    waiting_duration_minutes: 3,
    transfer_duration_minutes: 2,
    distance_km: 1.8,
  },
  {
    connection_code: 'conn_canal_kalma_metrobus',
    from_code: 'stop_canal_metrobus',
    to_code: 'stop_kalma_chowk',
    mode_code: 'metrobus',
    route_label: 'Metrobus Southbound (Demo)',
    fare_pkr: 30,
    travel_duration_minutes: 5,
    waiting_duration_minutes: 3,
    transfer_duration_minutes: 2,
    distance_km: 1.8,
  },
  {
    connection_code: 'conn_canal_ichhra_metrobus',
    from_code: 'stop_canal_metrobus',
    to_code: 'stop_ichhra',
    mode_code: 'metrobus',
    route_label: 'Metrobus Northbound (Demo)',
    fare_pkr: 30,
    travel_duration_minutes: 5,
    waiting_duration_minutes: 3,
    transfer_duration_minutes: 2,
    distance_km: 1.7,
  },
  {
    connection_code: 'conn_ichhra_canal_metrobus',
    from_code: 'stop_ichhra',
    to_code: 'stop_canal_metrobus',
    mode_code: 'metrobus',
    route_label: 'Metrobus Southbound (Demo)',
    fare_pkr: 30,
    travel_duration_minutes: 5,
    waiting_duration_minutes: 3,
    transfer_duration_minutes: 2,
    distance_km: 1.7,
  },
  {
    connection_code: 'conn_ichhra_mao_metrobus',
    from_code: 'stop_ichhra',
    to_code: 'stop_mao_college',
    mode_code: 'metrobus',
    route_label: 'Metrobus Northbound (Demo)',
    fare_pkr: 30,
    travel_duration_minutes: 9,
    waiting_duration_minutes: 3,
    transfer_duration_minutes: 2,
    distance_km: 3.9,
  },
  {
    connection_code: 'conn_mao_ichhra_metrobus',
    from_code: 'stop_mao_college',
    to_code: 'stop_ichhra',
    mode_code: 'metrobus',
    route_label: 'Metrobus Southbound (Demo)',
    fare_pkr: 30,
    travel_duration_minutes: 9,
    waiting_duration_minutes: 3,
    transfer_duration_minutes: 2,
    distance_km: 3.9,
  },

  // Canal Bank / PU New Campus / Thokar Niaz Baig / Emporium
  {
    connection_code: 'conn_canal_pu_feeder',
    from_code: 'stop_canal_metrobus',
    to_code: 'stop_pu_new_campus',
    mode_code: 'feeder_bus',
    route_label: 'Feeder FR-07 Canal Bank (Demo)',
    fare_pkr: 25,
    travel_duration_minutes: 10,
    waiting_duration_minutes: 4,
    transfer_duration_minutes: 2,
    distance_km: 3.5,
  },
  {
    connection_code: 'conn_pu_canal_feeder',
    from_code: 'stop_pu_new_campus',
    to_code: 'stop_canal_metrobus',
    mode_code: 'feeder_bus',
    route_label: 'Feeder FR-07 Canal Bank (Demo)',
    fare_pkr: 25,
    travel_duration_minutes: 10,
    waiting_duration_minutes: 4,
    transfer_duration_minutes: 2,
    distance_km: 3.5,
  },
  {
    connection_code: 'conn_kalma_pu_local',
    from_code: 'stop_kalma_chowk',
    to_code: 'stop_pu_new_campus',
    mode_code: 'local_bus',
    route_label: 'Local Barkat Market-Campus Bus (Demo)',
    fare_pkr: 20,
    travel_duration_minutes: 17,
    waiting_duration_minutes: 6,
    transfer_duration_minutes: 2,
    distance_km: 4.1,
  },
  {
    connection_code: 'conn_pu_kalma_local',
    from_code: 'stop_pu_new_campus',
    to_code: 'stop_kalma_chowk',
    mode_code: 'local_bus',
    route_label: 'Local Campus-Barkat Market Bus (Demo)',
    fare_pkr: 20,
    travel_duration_minutes: 17,
    waiting_duration_minutes: 6,
    transfer_duration_minutes: 2,
    distance_km: 4.1,
  },
  {
    connection_code: 'conn_pu_emporium_feeder',
    from_code: 'stop_pu_new_campus',
    to_code: 'stop_emporium_johar',
    mode_code: 'feeder_bus',
    route_label: 'Feeder FR-18 Johar Town (Demo)',
    fare_pkr: 30,
    travel_duration_minutes: 14,
    waiting_duration_minutes: 5,
    transfer_duration_minutes: 2,
    distance_km: 4.8,
  },
  {
    connection_code: 'conn_emporium_pu_feeder',
    from_code: 'stop_emporium_johar',
    to_code: 'stop_pu_new_campus',
    mode_code: 'feeder_bus',
    route_label: 'Feeder FR-18 Johar Town (Demo)',
    fare_pkr: 30,
    travel_duration_minutes: 14,
    waiting_duration_minutes: 5,
    transfer_duration_minutes: 2,
    distance_km: 4.8,
  },
  {
    connection_code: 'conn_pu_thokar_electric',
    from_code: 'stop_pu_new_campus',
    to_code: 'stop_thokar_niaz_baig',
    mode_code: 'electric_bus',
    route_label: 'Electric Canal Express E-02 (Demo)',
    fare_pkr: 50,
    travel_duration_minutes: 15,
    waiting_duration_minutes: 4,
    transfer_duration_minutes: 2,
    distance_km: 6.2,
  },
  {
    connection_code: 'conn_thokar_pu_electric',
    from_code: 'stop_thokar_niaz_baig',
    to_code: 'stop_pu_new_campus',
    mode_code: 'electric_bus',
    route_label: 'Electric Canal Express E-02 (Demo)',
    fare_pkr: 50,
    travel_duration_minutes: 15,
    waiting_duration_minutes: 4,
    transfer_duration_minutes: 2,
    distance_km: 6.2,
  },
  {
    connection_code: 'conn_emporium_thokar_local',
    from_code: 'stop_emporium_johar',
    to_code: 'stop_thokar_niaz_baig',
    mode_code: 'local_bus',
    route_label: 'Local Johar-Thokar Wagon (Demo)',
    fare_pkr: 25,
    travel_duration_minutes: 12,
    waiting_duration_minutes: 5,
    transfer_duration_minutes: 2,
    distance_km: 3.9,
  },
  {
    connection_code: 'conn_thokar_emporium_local',
    from_code: 'stop_thokar_niaz_baig',
    to_code: 'stop_emporium_johar',
    mode_code: 'local_bus',
    route_label: 'Local Thokar-Johar Wagon (Demo)',
    fare_pkr: 25,
    travel_duration_minutes: 12,
    waiting_duration_minutes: 5,
    transfer_duration_minutes: 2,
    distance_km: 3.9,
  },

  // Orange Line Metro Train Spine: Ali Town <-> Thokar <-> Chauburji <-> Anarkali <-> Lakshmi <-> Railway Station
  {
    connection_code: 'conn_alitown_thokar_orange',
    from_code: 'stop_ali_town',
    to_code: 'stop_thokar_niaz_baig',
    mode_code: 'orange_line',
    route_label: 'Orange Line Metro Eastbound (Demo)',
    fare_pkr: 40,
    travel_duration_minutes: 7,
    waiting_duration_minutes: 4,
    transfer_duration_minutes: 2,
    distance_km: 3.5,
  },
  {
    connection_code: 'conn_thokar_alitown_orange',
    from_code: 'stop_thokar_niaz_baig',
    to_code: 'stop_ali_town',
    mode_code: 'orange_line',
    route_label: 'Orange Line Metro Westbound (Demo)',
    fare_pkr: 40,
    travel_duration_minutes: 7,
    waiting_duration_minutes: 4,
    transfer_duration_minutes: 2,
    distance_km: 3.5,
  },
  {
    connection_code: 'conn_thokar_chauburji_orange',
    from_code: 'stop_thokar_niaz_baig',
    to_code: 'stop_chauburji',
    mode_code: 'orange_line',
    route_label: 'Orange Line Metro Eastbound (Demo)',
    fare_pkr: 40,
    travel_duration_minutes: 16,
    waiting_duration_minutes: 4,
    transfer_duration_minutes: 2,
    distance_km: 9.8,
  },
  {
    connection_code: 'conn_chauburji_thokar_orange',
    from_code: 'stop_chauburji',
    to_code: 'stop_thokar_niaz_baig',
    mode_code: 'orange_line',
    route_label: 'Orange Line Metro Westbound (Demo)',
    fare_pkr: 40,
    travel_duration_minutes: 16,
    waiting_duration_minutes: 4,
    transfer_duration_minutes: 2,
    distance_km: 9.8,
  },
  {
    connection_code: 'conn_chauburji_anarkali_orange',
    from_code: 'stop_chauburji',
    to_code: 'stop_anarkali',
    mode_code: 'orange_line',
    route_label: 'Orange Line Metro Eastbound (Demo)',
    fare_pkr: 40,
    travel_duration_minutes: 6,
    waiting_duration_minutes: 4,
    transfer_duration_minutes: 2,
    distance_km: 2.3,
  },
  {
    connection_code: 'conn_anarkali_chauburji_orange',
    from_code: 'stop_anarkali',
    to_code: 'stop_chauburji',
    mode_code: 'orange_line',
    route_label: 'Orange Line Metro Westbound (Demo)',
    fare_pkr: 40,
    travel_duration_minutes: 6,
    waiting_duration_minutes: 4,
    transfer_duration_minutes: 2,
    distance_km: 2.3,
  },
  {
    connection_code: 'conn_anarkali_lakshmi_orange',
    from_code: 'stop_anarkali',
    to_code: 'stop_lakshmi_chowk',
    mode_code: 'orange_line',
    route_label: 'Orange Line Metro Eastbound (Demo)',
    fare_pkr: 40,
    travel_duration_minutes: 4,
    waiting_duration_minutes: 4,
    transfer_duration_minutes: 2,
    distance_km: 1.2,
  },
  {
    connection_code: 'conn_lakshmi_anarkali_orange',
    from_code: 'stop_lakshmi_chowk',
    to_code: 'stop_anarkali',
    mode_code: 'orange_line',
    route_label: 'Orange Line Metro Westbound (Demo)',
    fare_pkr: 40,
    travel_duration_minutes: 4,
    waiting_duration_minutes: 4,
    transfer_duration_minutes: 2,
    distance_km: 1.2,
  },
  {
    connection_code: 'conn_lakshmi_railway_orange',
    from_code: 'stop_lakshmi_chowk',
    to_code: 'stop_railway_station',
    mode_code: 'orange_line',
    route_label: 'Orange Line Metro Eastbound (Demo)',
    fare_pkr: 40,
    travel_duration_minutes: 5,
    waiting_duration_minutes: 4,
    transfer_duration_minutes: 2,
    distance_km: 1.5,
  },
  {
    connection_code: 'conn_railway_lakshmi_orange',
    from_code: 'stop_railway_station',
    to_code: 'stop_lakshmi_chowk',
    mode_code: 'orange_line',
    route_label: 'Orange Line Metro Westbound (Demo)',
    fare_pkr: 40,
    travel_duration_minutes: 5,
    waiting_duration_minutes: 4,
    transfer_duration_minutes: 2,
    distance_km: 1.5,
  },

  // MAO College <-> Anarkali Walking Interchange & Mall Road connections
  {
    connection_code: 'conn_mao_anarkali_walk',
    from_code: 'stop_mao_college',
    to_code: 'stop_anarkali',
    mode_code: 'walking',
    route_label: 'Walk MAO Metrobus to Anarkali Orange Line',
    fare_pkr: 0,
    travel_duration_minutes: 10,
    waiting_duration_minutes: 0,
    transfer_duration_minutes: 2,
    distance_km: 0.85,
  },
  {
    connection_code: 'conn_anarkali_mao_walk',
    from_code: 'stop_anarkali',
    to_code: 'stop_mao_college',
    mode_code: 'walking',
    route_label: 'Walk Anarkali Orange Line to MAO Metrobus',
    fare_pkr: 0,
    travel_duration_minutes: 10,
    waiting_duration_minutes: 0,
    transfer_duration_minutes: 2,
    distance_km: 0.85,
  },
  {
    connection_code: 'conn_anarkali_mall_local',
    from_code: 'stop_anarkali',
    to_code: 'stop_mall_regal',
    mode_code: 'local_bus',
    route_label: 'Mall Road Local Bus (Demo)',
    fare_pkr: 20,
    travel_duration_minutes: 7,
    waiting_duration_minutes: 5,
    transfer_duration_minutes: 1,
    distance_km: 1.6,
  },
  {
    connection_code: 'conn_mall_anarkali_local',
    from_code: 'stop_mall_regal',
    to_code: 'stop_anarkali',
    mode_code: 'local_bus',
    route_label: 'Mall Road Local Bus (Demo)',
    fare_pkr: 20,
    travel_duration_minutes: 7,
    waiting_duration_minutes: 5,
    transfer_duration_minutes: 1,
    distance_km: 1.6,
  },
  {
    connection_code: 'conn_mall_gulberg_electric',
    from_code: 'stop_mall_regal',
    to_code: 'stop_gulberg_main_blvd',
    mode_code: 'electric_bus',
    route_label: 'Electric Route E-01 Mall-Gulberg (Demo)',
    fare_pkr: 55,
    travel_duration_minutes: 14,
    waiting_duration_minutes: 5,
    transfer_duration_minutes: 2,
    distance_km: 5.1,
  },
  {
    connection_code: 'conn_gulberg_mall_electric',
    from_code: 'stop_gulberg_main_blvd',
    to_code: 'stop_mall_regal',
    mode_code: 'electric_bus',
    route_label: 'Electric Route E-01 Gulberg-Mall (Demo)',
    fare_pkr: 55,
    travel_duration_minutes: 14,
    waiting_duration_minutes: 5,
    transfer_duration_minutes: 2,
    distance_km: 5.1,
  },

  // Eastern Corridor: Model Town / Gulberg / Liberty <-> DHA Phase 5 <-> Airport
  {
    connection_code: 'conn_modeltown_dha_feeder',
    from_code: 'stop_model_town',
    to_code: 'stop_dha_phase5',
    mode_code: 'feeder_bus',
    route_label: 'Feeder FR-24 Model Town-DHA (Demo)',
    fare_pkr: 40,
    travel_duration_minutes: 22,
    waiting_duration_minutes: 6,
    transfer_duration_minutes: 2,
    distance_km: 8.6,
  },
  {
    connection_code: 'conn_dha_modeltown_feeder',
    from_code: 'stop_dha_phase5',
    to_code: 'stop_model_town',
    mode_code: 'feeder_bus',
    route_label: 'Feeder FR-24 DHA-Model Town (Demo)',
    fare_pkr: 40,
    travel_duration_minutes: 22,
    waiting_duration_minutes: 6,
    transfer_duration_minutes: 2,
    distance_km: 8.6,
  },
  {
    connection_code: 'conn_liberty_dha_electric',
    from_code: 'stop_liberty_market',
    to_code: 'stop_dha_phase5',
    mode_code: 'electric_bus',
    route_label: 'Electric Route E-08 Gulberg-DHA (Demo)',
    fare_pkr: 90,
    travel_duration_minutes: 21,
    waiting_duration_minutes: 5,
    transfer_duration_minutes: 2,
    distance_km: 8.9,
  },
  {
    connection_code: 'conn_dha_liberty_electric',
    from_code: 'stop_dha_phase5',
    to_code: 'stop_liberty_market',
    mode_code: 'electric_bus',
    route_label: 'Electric Route E-08 DHA-Gulberg (Demo)',
    fare_pkr: 90,
    travel_duration_minutes: 21,
    waiting_duration_minutes: 5,
    transfer_duration_minutes: 2,
    distance_km: 8.9,
  },
  {
    connection_code: 'conn_gulberg_airport_electric',
    from_code: 'stop_gulberg_main_blvd',
    to_code: 'stop_airport',
    mode_code: 'electric_bus',
    route_label: 'Airport Electric Link E-09 (Demo)',
    fare_pkr: 100,
    travel_duration_minutes: 18,
    waiting_duration_minutes: 6,
    transfer_duration_minutes: 2,
    distance_km: 7.4,
  },
  {
    connection_code: 'conn_airport_gulberg_electric',
    from_code: 'stop_airport',
    to_code: 'stop_gulberg_main_blvd',
    mode_code: 'electric_bus',
    route_label: 'Airport Electric Link E-09 (Demo)',
    fare_pkr: 100,
    travel_duration_minutes: 18,
    waiting_duration_minutes: 6,
    transfer_duration_minutes: 2,
    distance_km: 7.4,
  },
  {
    connection_code: 'conn_dha_airport_local',
    from_code: 'stop_dha_phase5',
    to_code: 'stop_airport',
    mode_code: 'local_bus',
    route_label: 'Ring Road Local Connector (Demo)',
    fare_pkr: 45,
    travel_duration_minutes: 20,
    waiting_duration_minutes: 8,
    transfer_duration_minutes: 2,
    distance_km: 6.8,
  },
  {
    connection_code: 'conn_airport_dha_local',
    from_code: 'stop_airport',
    to_code: 'stop_dha_phase5',
    mode_code: 'local_bus',
    route_label: 'Ring Road Local Connector (Demo)',
    fare_pkr: 45,
    travel_duration_minutes: 20,
    waiting_duration_minutes: 8,
    transfer_duration_minutes: 2,
    distance_km: 6.8,
  },
];

export async function runSeed(): Promise<void> {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // 1. Seed Transport Modes
    const modeIdByCode = new Map<string, string>();
    for (const mode of TRANSPORT_MODES) {
      const res = await client.query<{ id: string }>(
        `
        INSERT INTO transport_modes (code, name, description, color_hex, is_public_transport, is_active)
        VALUES ($1, $2, $3, $4, $5, TRUE)
        ON CONFLICT (code) DO UPDATE SET
          name = EXCLUDED.name,
          description = EXCLUDED.description,
          color_hex = EXCLUDED.color_hex,
          is_public_transport = EXCLUDED.is_public_transport,
          is_active = TRUE,
          updated_at = NOW()
        RETURNING id
        `,
        [mode.code, mode.name, mode.description, mode.color_hex, mode.is_public_transport]
      );
      modeIdByCode.set(mode.code, res.rows[0].id);
    }

    // 2. Seed Transport Stops
    const stopIdByCode = new Map<string, string>();
    for (const stop of TRANSPORT_STOPS) {
      const res = await client.query<{ id: string }>(
        `
        INSERT INTO transport_stops (
          code, name, area, latitude, longitude, stop_type, description,
          lighting_info, accessibility_info, is_active, data_source, verification_status, last_verified_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, TRUE, 'MoveSmart Lahore Demonstration Dataset (Illustrative)', 'demonstration', NOW())
        ON CONFLICT (code) DO UPDATE SET
          name = EXCLUDED.name,
          area = EXCLUDED.area,
          latitude = EXCLUDED.latitude,
          longitude = EXCLUDED.longitude,
          stop_type = EXCLUDED.stop_type,
          description = EXCLUDED.description,
          lighting_info = EXCLUDED.lighting_info,
          accessibility_info = EXCLUDED.accessibility_info,
          is_active = TRUE,
          data_source = EXCLUDED.data_source,
          verification_status = EXCLUDED.verification_status,
          updated_at = NOW()
        RETURNING id
        `,
        [
          stop.code,
          stop.name,
          stop.area,
          stop.latitude,
          stop.longitude,
          stop.stop_type,
          stop.description,
          stop.lighting_info,
          stop.accessibility_info,
        ]
      );
      stopIdByCode.set(stop.code, res.rows[0].id);
    }

    // 3. Seed Transport Connections
    for (const conn of TRANSPORT_CONNECTIONS) {
      const fromId = stopIdByCode.get(conn.from_code);
      const toId = stopIdByCode.get(conn.to_code);
      const modeId = modeIdByCode.get(conn.mode_code);

      if (!fromId || !toId || !modeId) {
        throw new Error(`Invalid seed reference in connection ${conn.connection_code}`);
      }

      await client.query(
        `
        INSERT INTO transport_connections (
          connection_code, from_stop_id, to_stop_id, mode_id, route_label,
          fare_pkr, travel_duration_minutes, waiting_duration_minutes, transfer_duration_minutes,
          distance_km, route_geometry, geometry_type, is_active, data_source, verification_status, last_verified_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NULL, 'schematic', TRUE, 'MoveSmart Lahore Demonstration Dataset (Illustrative)', 'demonstration', NOW())
        ON CONFLICT (connection_code) DO UPDATE SET
          from_stop_id = EXCLUDED.from_stop_id,
          to_stop_id = EXCLUDED.to_stop_id,
          mode_id = EXCLUDED.mode_id,
          route_label = EXCLUDED.route_label,
          fare_pkr = EXCLUDED.fare_pkr,
          travel_duration_minutes = EXCLUDED.travel_duration_minutes,
          waiting_duration_minutes = EXCLUDED.waiting_duration_minutes,
          transfer_duration_minutes = EXCLUDED.transfer_duration_minutes,
          distance_km = EXCLUDED.distance_km,
          geometry_type = 'schematic',
          is_active = TRUE,
          data_source = EXCLUDED.data_source,
          verification_status = EXCLUDED.verification_status,
          updated_at = NOW()
        `,
        [
          conn.connection_code,
          fromId,
          toId,
          modeId,
          conn.route_label,
          conn.fare_pkr,
          conn.travel_duration_minutes,
          conn.waiting_duration_minutes,
          conn.transfer_duration_minutes,
          conn.distance_km,
        ]
      );
    }

    // 4. Seed Dataset Provenance Metadata
    await client.query(
      `
      INSERT INTO dataset_metadata (dataset_key, title, source_description, verification_status, notes)
      VALUES (
        'lahore_demo_v1',
        'Lahore Multi-Modal Demonstration Transit Network',
        'Illustrative demonstration dataset created for MoveSmart hackathon evaluation covering 18 Lahore stops and 52 directed connections across Walking, Orange Line, Metrobus, Electric Bus, Feeder Bus, and Local Bus.',
        'demonstration',
        'Fares, waiting intervals, travel durations, and coordinates are illustrative demonstration estimates — not official Punjab Mass Transit Authority (PMA) timetables or live vehicle feeds.'
      )
      ON CONFLICT (dataset_key) DO UPDATE SET
        title = EXCLUDED.title,
        source_description = EXCLUDED.source_description,
        verification_status = EXCLUDED.verification_status,
        notes = EXCLUDED.notes,
        last_updated_at = NOW()
      `
    );

    // 5. Seed Demo Users (Idempotent)
    const demoPassHash = await bcrypt.hash('DemoPass123!', 10);
    const adminPassHash = await bcrypt.hash('AdminPass123!', 10);

    await client.query(
      `
      INSERT INTO users (name, email, password_hash, role)
      VALUES
        ('Amina Commuter (Demo)', 'demo@movesmart.pk', $1, 'commuter'),
        ('MoveSmart Moderator (Demo)', 'admin@movesmart.pk', $2, 'admin')
      ON CONFLICT (email) DO NOTHING
      `,
      [demoPassHash, adminPassHash]
    );

    // 6. Seed Sample Unverified Disruption Reports (Only if table is currently empty)
    const existingReports = await client.query<{ count: string }>('SELECT COUNT(*) AS count FROM disruption_reports');
    if (Number(existingReports.rows[0].count) === 0) {
      const canalStopId = stopIdByCode.get('stop_canal_metrobus') ?? null;
      const libertyStopId = stopIdByCode.get('stop_liberty_market') ?? null;
      const feederModeId = modeIdByCode.get('feeder_bus') ?? null;
      const localModeId = modeIdByCode.get('local_bus') ?? null;

      await client.query(
        `
        INSERT INTO disruption_reports (
          category, description, mode_id, stop_id, latitude, longitude,
          status, verification_status, provenance, expires_at
        )
        VALUES
          (
            'unusual_delay',
            'Heavy evening congestion reported near Canal Bank feeder bay; boarding delayed ~10 mins (demonstration sample report).',
            $1, $2, 31.5169, 74.3249, 'pending', 'unverified', 'seed_demonstration_report', NOW() + INTERVAL '24 hours'
          ),
          (
            'crowding',
            'High passenger crowding observed at Liberty Market bus stop during peak shopping hours (demonstration sample report).',
            $3, $4, 31.5112, 74.3426, 'pending', 'unverified', 'seed_demonstration_report', NOW() + INTERVAL '24 hours'
          )
        `,
        [feederModeId, canalStopId, localModeId, libertyStopId]
      );
    }

    await client.query('COMMIT');
    logger.info('Seed completed successfully', {
      modes: TRANSPORT_MODES.length,
      stops: TRANSPORT_STOPS.length,
      connections: TRANSPORT_CONNECTIONS.length,
    });
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
