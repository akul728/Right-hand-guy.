/**
 * Syllabus taxonomy seed — subjects → chapters → topics.
 * Weightage values are approximate planning guidance (editable in Admin),
 * not official exam data.
 */

export type TopicSeed = { name: string };
export type ChapterSeed = {
  name: string;
  slug: string;
  classLevel: "11" | "12";
  weightage: number;
  topics: string[];
};
export type SubjectSeed = {
  code: string;
  name: string;
  color: string;
  icon: string;
  chapters: ChapterSeed[];
};

const ch = (
  name: string,
  slug: string,
  classLevel: "11" | "12",
  weightage: number,
  topics: string[],
): ChapterSeed => ({ name, slug, classLevel, weightage, topics });

export const SUBJECT_SEED: SubjectSeed[] = [
  {
    code: "physics",
    name: "Physics",
    color: "sky",
    icon: "atom",
    chapters: [
      ch("Units, Dimensions & Measurement", "units-and-measurement", "11", 3, [
        "Dimensional analysis",
        "Significant figures",
        "Error analysis",
      ]),
      ch("Kinematics", "kinematics", "11", 5, [
        "Motion in a straight line",
        "Relative motion",
        "Projectile motion",
      ]),
      ch("Laws of Motion", "laws-of-motion", "11", 5, [
        "Newton's laws",
        "Friction",
        "Circular motion dynamics",
      ]),
      ch("Work, Energy & Power", "work-energy-power", "11", 4, [
        "Work-energy theorem",
        "Conservation of energy",
        "Power and efficiency",
      ]),
      ch("Rotational Motion", "rotational-motion", "11", 6, [
        "Moment of inertia",
        "Torque and angular momentum",
        "Rolling motion",
      ]),
      ch("Gravitation", "gravitation", "11", 4, [
        "Gravitational field & potential",
        "Satellites and orbits",
        "Escape velocity",
      ]),
      ch("Mechanical Properties of Matter", "mechanical-properties", "11", 4, [
        "Elasticity",
        "Fluid statics",
        "Bernoulli & viscosity",
      ]),
      ch("Thermal Physics & Calorimetry", "thermal-physics", "11", 3, [
        "Thermal expansion",
        "Calorimetry",
        "Heat transfer",
      ]),
      ch("Thermodynamics", "thermodynamics-physics", "11", 5, [
        "First law",
        "Thermodynamic processes",
        "Heat engines & second law",
      ]),
      ch("Kinetic Theory of Gases", "kinetic-theory", "11", 3, [
        "Ideal gas equation",
        "RMS speed & degrees of freedom",
        "Mean free path",
      ]),
      ch("Oscillations", "oscillations", "11", 4, [
        "Simple harmonic motion",
        "Spring & pendulum systems",
        "Damped and forced oscillations",
      ]),
      ch("Waves & Sound", "waves", "11", 4, [
        "Progressive waves",
        "Standing waves & resonance",
        "Doppler effect",
      ]),
      ch("Electrostatics", "electrostatics", "12", 7, [
        "Coulomb's law & electric field",
        "Gauss's law",
        "Potential and capacitance",
      ]),
      ch("Current Electricity", "current-electricity", "12", 7, [
        "Ohm's law & resistivity",
        "Kirchhoff's laws",
        "Wheatstone bridge & potentiometer",
      ]),
      ch("Moving Charges & Magnetism", "magnetic-effects", "12", 6, [
        "Biot-Savart & Ampere's law",
        "Force on current carrying conductor",
        "Moving coil galvanometer",
      ]),
      ch("Magnetism & Matter", "magnetism-and-matter", "12", 2, [
        "Bar magnet & magnetic dipole",
        "Magnetic materials",
      ]),
      ch("Electromagnetic Induction", "electromagnetic-induction", "12", 5, [
        "Faraday & Lenz laws",
        "Self and mutual inductance",
        "Motional emf",
      ]),
      ch("Alternating Current", "alternating-current", "12", 4, [
        "AC circuits & phasors",
        "LCR resonance",
        "Transformers & power factor",
      ]),
      ch("Electromagnetic Waves", "electromagnetic-waves", "12", 2, [
        "Displacement current",
        "EM spectrum",
      ]),
      ch("Ray Optics & Optical Instruments", "ray-optics", "12", 6, [
        "Reflection & mirrors",
        "Refraction & lenses",
        "Prism and dispersion",
      ]),
      ch("Wave Optics", "wave-optics", "12", 4, [
        "Young's double slit",
        "Diffraction",
        "Polarisation",
      ]),
      ch("Dual Nature of Radiation & Matter", "dual-nature", "12", 3, [
        "Photoelectric effect",
        "de Broglie wavelength",
      ]),
      ch("Atoms & Nuclei", "atoms-and-nuclei", "12", 4, [
        "Bohr model",
        "Radioactivity",
        "Nuclear energy",
      ]),
      ch("Semiconductor Electronics", "semiconductors", "12", 4, [
        "p-n junction & diodes",
        "Transistors",
        "Logic gates",
      ]),
    ],
  },
  {
    code: "chemistry",
    name: "Chemistry",
    color: "emerald",
    icon: "flask",
    chapters: [
      ch("Some Basic Concepts of Chemistry", "basic-concepts", "11", 5, [
        "Mole concept",
        "Stoichiometry",
        "Concentration terms",
      ]),
      ch("Atomic Structure", "atomic-structure", "11", 5, [
        "Bohr model & spectra",
        "Quantum numbers",
        "Electronic configuration",
      ]),
      ch("Classification of Elements & Periodicity", "periodicity", "11", 4, [
        "Periodic trends",
        "Ionisation enthalpy & electronegativity",
      ]),
      ch("Chemical Bonding & Molecular Structure", "chemical-bonding", "11", 7, [
        "VSEPR & hybridisation",
        "Molecular orbital theory",
        "Intermolecular forces",
      ]),
      ch("States of Matter", "states-of-matter", "11", 3, [
        "Gas laws",
        "Kinetic molecular theory",
        "Liquid state",
      ]),
      ch("Chemical Thermodynamics", "thermodynamics-chemistry", "11", 5, [
        "First law & enthalpy",
        "Hess's law",
        "Entropy & Gibbs energy",
      ]),
      ch("Chemical Equilibrium", "chemical-equilibrium", "11", 4, [
        "Equilibrium constant",
        "Le Chatelier's principle",
      ]),
      ch("Ionic Equilibrium", "ionic-equilibrium", "11", 4, [
        "pH and buffers",
        "Solubility product",
        "Salt hydrolysis",
      ]),
      ch("Redox Reactions", "redox-reactions", "11", 3, [
        "Oxidation number",
        "Balancing redox equations",
      ]),
      ch("s-Block Elements", "s-block", "11", 2, ["Alkali metals", "Alkaline earth metals"]),
      ch("p-Block Elements (Group 13-14)", "p-block-13-14", "11", 3, [
        "Boron family",
        "Carbon family",
      ]),
      ch("Organic Chemistry: Basic Principles", "goc", "11", 6, [
        "Nomenclature",
        "Electronic effects",
        "Reaction intermediates & mechanisms",
      ]),
      ch("Hydrocarbons", "hydrocarbons", "11", 4, [
        "Alkanes & alkenes",
        "Alkynes",
        "Aromatic hydrocarbons",
      ]),
      ch("Solutions", "solutions", "12", 4, [
        "Concentration & Raoult's law",
        "Colligative properties",
      ]),
      ch("Electrochemistry", "electrochemistry", "12", 5, [
        "Electrode potential & Nernst equation",
        "Conductance",
        "Electrolysis & Faraday's laws",
      ]),
      ch("Chemical Kinetics", "chemical-kinetics", "12", 4, [
        "Rate laws & order",
        "Integrated rate equations",
        "Arrhenius equation",
      ]),
      ch("p-Block Elements (Group 15-18)", "p-block-15-18", "12", 5, [
        "Nitrogen & oxygen families",
        "Halogens",
        "Noble gases",
      ]),
      ch("d- and f-Block Elements", "d-f-block", "12", 4, [
        "Transition metal properties",
        "Lanthanoids & actinoids",
      ]),
      ch("Coordination Compounds", "coordination-compounds", "12", 5, [
        "Nomenclature & isomerism",
        "Valence bond & crystal field theory",
      ]),
      ch("Haloalkanes & Haloarenes", "haloalkanes", "12", 4, [
        "Nucleophilic substitution",
        "Elimination reactions",
      ]),
      ch("Alcohols, Phenols & Ethers", "alcohols-phenols-ethers", "12", 4, [
        "Preparation & properties",
        "Reactions of phenols",
      ]),
      ch("Aldehydes, Ketones & Carboxylic Acids", "carbonyl-compounds", "12", 6, [
        "Nucleophilic addition",
        "Named reactions",
        "Acidity of carboxylic acids",
      ]),
      ch("Amines", "amines", "12", 3, ["Basicity of amines", "Diazonium salts"]),
      ch("Biomolecules & Polymers", "biomolecules", "12", 3, [
        "Carbohydrates & proteins",
        "Polymers",
      ]),
    ],
  },
  {
    code: "mathematics",
    name: "Mathematics",
    color: "violet",
    icon: "sigma",
    chapters: [
      ch("Sets, Relations & Functions", "sets-relations-functions", "11", 4, [
        "Sets and Venn diagrams",
        "Types of relations",
        "Domain, range & composition",
      ]),
      ch("Complex Numbers", "complex-numbers", "11", 5, [
        "Algebra of complex numbers",
        "Modulus & argument",
        "De Moivre's theorem",
      ]),
      ch("Quadratic Equations", "quadratic-equations", "11", 5, [
        "Nature of roots",
        "Relation between roots & coefficients",
        "Inequalities",
      ]),
      ch("Permutations & Combinations", "permutations-combinations", "11", 4, [
        "Arrangements",
        "Selections",
        "Distribution problems",
      ]),
      ch("Binomial Theorem", "binomial-theorem", "11", 3, [
        "General & middle term",
        "Binomial coefficients",
      ]),
      ch("Sequences & Series", "sequences-series", "11", 5, [
        "AP and GP",
        "Special series",
        "AM-GM inequality",
      ]),
      ch("Trigonometry", "trigonometry", "11", 5, [
        "Trigonometric identities",
        "Trigonometric equations",
        "Properties of triangles",
      ]),
      ch("Straight Lines", "straight-lines", "11", 4, [
        "Slope and forms of a line",
        "Distance & angle between lines",
        "Family of lines",
      ]),
      ch("Circles", "circles", "11", 4, ["Equation of a circle", "Tangents & normals"]),
      ch("Conic Sections", "conic-sections", "11", 5, ["Parabola", "Ellipse", "Hyperbola"]),
      ch("Statistics", "statistics", "11", 2, ["Mean, median, mode", "Variance & standard deviation"]),
      ch("Mathematical Reasoning", "mathematical-reasoning", "11", 2, [
        "Statements & connectives",
        "Truth tables",
      ]),
      ch("Matrices & Determinants", "matrices-determinants", "12", 6, [
        "Matrix algebra",
        "Determinants & properties",
        "System of linear equations",
      ]),
      ch("Inverse Trigonometric Functions", "inverse-trigonometry", "12", 2, [
        "Principal values",
        "Identities",
      ]),
      ch("Limits, Continuity & Differentiability", "limits-continuity", "12", 6, [
        "Evaluation of limits",
        "Continuity",
        "Differentiability",
      ]),
      ch("Differentiation & Applications", "application-of-derivatives", "12", 6, [
        "Rate of change",
        "Tangents & normals",
        "Maxima and minima",
      ]),
      ch("Indefinite & Definite Integration", "integration", "12", 7, [
        "Standard integrals & substitution",
        "Integration by parts",
        "Definite integral properties",
      ]),
      ch("Area Under Curves", "area-under-curves", "12", 3, ["Area between curves"]),
      ch("Differential Equations", "differential-equations", "12", 4, [
        "Variable separable",
        "Linear differential equations",
      ]),
      ch("Vector Algebra", "vector-algebra", "12", 4, [
        "Dot and cross product",
        "Scalar triple product",
      ]),
      ch("Three Dimensional Geometry", "three-dimensional-geometry", "12", 5, [
        "Lines in space",
        "Planes",
        "Shortest distance",
      ]),
      ch("Probability", "probability", "12", 5, [
        "Classical probability",
        "Conditional probability & Bayes",
        "Binomial distribution",
      ]),
    ],
  },
];
