export interface Exercise {
  _id: string;
  name: string;
  muscleGroup: string;
}

export const MUSCLE_GROUPS: { key: string; label: string }[] = [
  { key: 'pecho',   label: 'Pecho'   },
  { key: 'espalda', label: 'Espalda' },
  { key: 'pierna',  label: 'Pierna'  },
  { key: 'hombros', label: 'Hombros' },
  { key: 'biceps',  label: 'Bíceps'  },
  { key: 'triceps', label: 'Tríceps' },
];
