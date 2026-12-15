// ============================================================================
// Day 1: Multi-Constraint Graph Dataset (NIT Hamirpur Campus Topology)
// ============================================================================

export const NODES = [
  { id: 'N1', name: 'Main Gate (Anu)', x: 85, y: 425, elevation: 855, zone: 'Entry' },
  { id: 'N2', name: 'Admin & Auditorium', x: 215, y: 315, elevation: 880, zone: 'Central' },
  { id: 'N3', name: 'Central Library', x: 245, y: 465, elevation: 870, zone: 'Academic' },
  { id: 'N4', name: 'New Lecture Hall (NLH)', x: 385, y: 385, elevation: 900, zone: 'Academic' },
  { id: 'N5', name: 'Computer Centre & CSE', x: 375, y: 215, elevation: 915, zone: 'Academic' },
  { id: 'N6', name: 'Robotics & Workshops', x: 525, y: 145, elevation: 930, zone: 'Labs' },
  { id: 'N7', name: 'Open Air Theatre (OAT)', x: 535, y: 310, elevation: 910, zone: 'Central' },
  { id: 'N8', name: 'SAC & Sports Ground', x: 540, y: 475, elevation: 875, zone: 'Athletics' },
  { id: 'N9', name: 'Kailash Hostel & 4-H', x: 705, y: 445, elevation: 885, zone: 'Hostels' },
  { id: 'N10', name: 'Himadri & Himgiri BH', x: 715, y: 245, elevation: 945, zone: 'Hostels' },
  { id: 'N11', name: 'Udaygiri & Neelkanth BH', x: 860, y: 165, elevation: 965, zone: 'North Ridge' },
  { id: 'N12', name: 'Ambika & Parvati GH', x: 870, y: 355, elevation: 935, zone: 'Hostels' }
];

// Each edge models a campus pathway with 3 real-world attributes:
// - distance: physical path length in meters (strictly >= Euclidean pixel distance)
// - climb: elevation gain penalty in meters across NITH's stepped slopes
// - crowd: foot-traffic congestion index (1 = quiet, 10 = peak class-change rush)
export const RAW_EDGES = [
  { id: 'E1', from: 'N1', to: 'N2', distance: 185, climb: 25, crowd: 6 },
  { id: 'E2', from: 'N1', to: 'N3', distance: 175, climb: 15, crowd: 7 },
  { id: 'E3', from: 'N2', to: 'N3', distance: 165, climb: 10, crowd: 5 },
  { id: 'E4', from: 'N2', to: 'N5', distance: 200, climb: 35, crowd: 5 },
  { id: 'E5', from: 'N2', to: 'N4', distance: 195, climb: 20, crowd: 7 },
  { id: 'E6', from: 'N3', to: 'N4', distance: 175, climb: 30, crowd: 9 },
  { id: 'E7', from: 'N3', to: 'N8', distance: 310, climb: 15, crowd: 6 },
  { id: 'E8', from: 'N4', to: 'N5', distance: 180, climb: 15, crowd: 6 },
  { id: 'E9', from: 'N4', to: 'N7', distance: 175, climb: 15, crowd: 8 },
  { id: 'E10', from: 'N4', to: 'N8', distance: 190, climb: 25, crowd: 7 },
  { id: 'E11', from: 'N5', to: 'N6', distance: 175, climb: 15, crowd: 3 },
  { id: 'E12', from: 'N5', to: 'N7', distance: 195, climb: 10, crowd: 5 },
  { id: 'E13', from: 'N6', to: 'N7', distance: 175, climb: 20, crowd: 4 },
  { id: 'E14', from: 'N6', to: 'N10', distance: 225, climb: 25, crowd: 3 },
  { id: 'E15', from: 'N7', to: 'N8', distance: 175, climb: 35, crowd: 9 },
  { id: 'E16', from: 'N7', to: 'N10', distance: 205, climb: 35, crowd: 5 },
  { id: 'E17', from: 'N8', to: 'N9', distance: 180, climb: 10, crowd: 8 },
  { id: 'E18', from: 'N9', to: 'N10', distance: 220, climb: 65, crowd: 4 },
  { id: 'E19', from: 'N9', to: 'N12', distance: 205, climb: 50, crowd: 5 },
  { id: 'E20', from: 'N10', to: 'N11', distance: 175, climb: 20, crowd: 3 },
  { id: 'E21', from: 'N10', to: 'N12', distance: 200, climb: 15, crowd: 3 },
  { id: 'E22', from: 'N11', to: 'N12', distance: 200, climb: 30, crowd: 2 }
];