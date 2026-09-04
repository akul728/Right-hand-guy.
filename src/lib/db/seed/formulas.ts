/**
 * Formula sheet seed — standard textbook relations (facts, not copyrighted
 * coaching material). Extend legitimately through Admin → Formulas or import.
 */

export type FormulaSeed = {
  subject: "physics" | "chemistry" | "mathematics";
  chapter: string;
  topic: string;
  title: string;
  expression: string;
  description?: string;
  tags?: string[];
};

export const FORMULA_SEED: FormulaSeed[] = [
  // Physics
  { subject: "physics", chapter: "kinematics", topic: "Equations of motion", title: "Velocity–time", expression: "v = u + at", description: "Uniform acceleration only." },
  { subject: "physics", chapter: "kinematics", topic: "Equations of motion", title: "Displacement–time", expression: "s = ut + ½at²" },
  { subject: "physics", chapter: "kinematics", topic: "Equations of motion", title: "Velocity–displacement", expression: "v² = u² + 2as" },
  { subject: "physics", chapter: "kinematics", topic: "Projectile motion", title: "Range of a projectile", expression: "R = u² sin2θ / g" },
  { subject: "physics", chapter: "laws-of-motion", topic: "Friction", title: "Limiting friction", expression: "f_max = μN" },
  { subject: "physics", chapter: "work-energy-power", topic: "Energy", title: "Kinetic energy", expression: "K = ½mv²" },
  { subject: "physics", chapter: "work-energy-power", topic: "Power", title: "Instantaneous power", expression: "P = F·v" },
  { subject: "physics", chapter: "rotational-motion", topic: "Moment of inertia", title: "Parallel axis theorem", expression: "I = I_cm + Md²" },
  { subject: "physics", chapter: "rotational-motion", topic: "Standard bodies", title: "Solid sphere about diameter", expression: "I = (2/5)MR²" },
  { subject: "physics", chapter: "gravitation", topic: "Orbits", title: "Escape velocity", expression: "v_e = √(2GM/R)" },
  { subject: "physics", chapter: "gravitation", topic: "Orbits", title: "Orbital velocity", expression: "v_o = √(GM/r)" },
  { subject: "physics", chapter: "thermodynamics-physics", topic: "First law", title: "First law of thermodynamics", expression: "ΔU = Q − W" },
  { subject: "physics", chapter: "thermodynamics-physics", topic: "Processes", title: "Adiabatic relation", expression: "PV^γ = constant" },
  { subject: "physics", chapter: "kinetic-theory", topic: "Speeds", title: "RMS speed", expression: "v_rms = √(3RT/M)" },
  { subject: "physics", chapter: "oscillations", topic: "SHM", title: "Time period (spring)", expression: "T = 2π√(m/k)" },
  { subject: "physics", chapter: "oscillations", topic: "SHM", title: "Time period (simple pendulum)", expression: "T = 2π√(L/g)" },
  { subject: "physics", chapter: "waves", topic: "Standing waves", title: "Fundamental frequency of a string", expression: "f₁ = v / 2L" },
  { subject: "physics", chapter: "electrostatics", topic: "Coulomb's law", title: "Force between point charges", expression: "F = kq₁q₂/r², k = 9×10⁹ N·m²/C²" },
  { subject: "physics", chapter: "electrostatics", topic: "Capacitance", title: "Parallel plate capacitor", expression: "C = ε₀A/d" },
  { subject: "physics", chapter: "electrostatics", topic: "Capacitance", title: "Energy stored", expression: "U = ½CV² = Q²/2C" },
  { subject: "physics", chapter: "current-electricity", topic: "Ohm's law", title: "Resistance of a conductor", expression: "R = ρL/A" },
  { subject: "physics", chapter: "current-electricity", topic: "Circuits", title: "Wheatstone balance", expression: "P/Q = R/S" },
  { subject: "physics", chapter: "magnetic-effects", topic: "Magnetic force", title: "Lorentz force", expression: "F = q(v × B)" },
  { subject: "physics", chapter: "electromagnetic-induction", topic: "Faraday's law", title: "Induced emf", expression: "ε = −N dΦ/dt" },
  { subject: "physics", chapter: "alternating-current", topic: "LCR", title: "Resonant frequency", expression: "f₀ = 1 / (2π√(LC))" },
  { subject: "physics", chapter: "ray-optics", topic: "Lenses", title: "Lens formula", expression: "1/v − 1/u = 1/f" },
  { subject: "physics", chapter: "ray-optics", topic: "Lenses", title: "Lens maker's formula", expression: "1/f = (n − 1)(1/R₁ − 1/R₂)" },
  { subject: "physics", chapter: "wave-optics", topic: "Interference", title: "YDSE fringe width", expression: "β = λD/d" },
  { subject: "physics", chapter: "dual-nature", topic: "Photoelectric effect", title: "Einstein's equation", expression: "K_max = hν − φ" },
  { subject: "physics", chapter: "atoms-and-nuclei", topic: "Bohr model", title: "Energy of nth orbit (H)", expression: "Eₙ = −13.6/n² eV" },

  // Chemistry
  { subject: "chemistry", chapter: "basic-concepts", topic: "Mole concept", title: "Moles from mass", expression: "n = given mass / molar mass" },
  { subject: "chemistry", chapter: "basic-concepts", topic: "Concentration", title: "Molarity", expression: "M = moles of solute / litre of solution" },
  { subject: "chemistry", chapter: "atomic-structure", topic: "Bohr model", title: "Rydberg equation", expression: "1/λ = R_H(1/n₁² − 1/n₂²)" },
  { subject: "chemistry", chapter: "atomic-structure", topic: "Wave nature", title: "de Broglie wavelength", expression: "λ = h/mv" },
  { subject: "chemistry", chapter: "thermodynamics-chemistry", topic: "Enthalpy", title: "ΔH and ΔU", expression: "ΔH = ΔU + Δn(g)RT" },
  { subject: "chemistry", chapter: "thermodynamics-chemistry", topic: "Spontaneity", title: "Gibbs free energy", expression: "ΔG = ΔH − TΔS" },
  { subject: "chemistry", chapter: "chemical-equilibrium", topic: "Equilibrium constant", title: "Kp–Kc relation", expression: "Kp = Kc(RT)^Δn" },
  { subject: "chemistry", chapter: "ionic-equilibrium", topic: "pH", title: "pH definition", expression: "pH = −log[H⁺], pH + pOH = 14" },
  { subject: "chemistry", chapter: "ionic-equilibrium", topic: "Buffers", title: "Henderson–Hasselbalch", expression: "pH = pKa + log([salt]/[acid])" },
  { subject: "chemistry", chapter: "electrochemistry", topic: "Nernst equation", title: "Nernst equation (298 K)", expression: "E = E° − (0.059/n) log Q" },
  { subject: "chemistry", chapter: "electrochemistry", topic: "Faraday's laws", title: "Mass deposited", expression: "w = (M/nF) × Q" },
  { subject: "chemistry", chapter: "chemical-kinetics", topic: "First order", title: "First order rate law", expression: "k = (2.303/t) log(a/(a−x))" },
  { subject: "chemistry", chapter: "chemical-kinetics", topic: "Arrhenius", title: "Arrhenius equation", expression: "k = A e^(−Ea/RT)" },
  { subject: "chemistry", chapter: "solutions", topic: "Colligative properties", title: "Elevation in boiling point", expression: "ΔTb = i·Kb·m" },
  { subject: "chemistry", chapter: "solutions", topic: "Colligative properties", title: "Osmotic pressure", expression: "π = iCRT" },

  // Mathematics
  { subject: "mathematics", chapter: "quadratic-equations", topic: "Roots", title: "Quadratic formula", expression: "x = (−b ± √(b² − 4ac)) / 2a" },
  { subject: "mathematics", chapter: "sequences-series", topic: "AP", title: "Sum of an AP", expression: "Sₙ = (n/2)[2a + (n−1)d]" },
  { subject: "mathematics", chapter: "sequences-series", topic: "GP", title: "Sum of a GP", expression: "Sₙ = a(1 − rⁿ)/(1 − r), |r| ≠ 1" },
  { subject: "mathematics", chapter: "binomial-theorem", topic: "General term", title: "General term", expression: "T_{r+1} = C(n, r) a^{n−r} b^r" },
  { subject: "mathematics", chapter: "trigonometry", topic: "Compound angles", title: "sin(A ± B)", expression: "sin A cos B ± cos A sin B" },
  { subject: "mathematics", chapter: "trigonometry", topic: "Triangles", title: "Sine rule", expression: "a/sinA = b/sinB = c/sinC = 2R" },
  { subject: "mathematics", chapter: "straight-lines", topic: "Distance", title: "Point to line distance", expression: "d = |ax₁ + by₁ + c| / √(a² + b²)" },
  { subject: "mathematics", chapter: "circles", topic: "Circle", title: "General circle", expression: "x² + y² + 2gx + 2fy + c = 0, r = √(g² + f² − c)" },
  { subject: "mathematics", chapter: "conic-sections", topic: "Ellipse", title: "Eccentricity of ellipse", expression: "e = √(1 − b²/a²)" },
  { subject: "mathematics", chapter: "limits-continuity", topic: "Standard limits", title: "sin x / x", expression: "limₓ→₀ (sin x)/x = 1" },
  { subject: "mathematics", chapter: "application-of-derivatives", topic: "Approximation", title: "Differential approximation", expression: "Δy ≈ f′(x)·Δx" },
  { subject: "mathematics", chapter: "integration", topic: "By parts", title: "Integration by parts", expression: "∫u dv = uv − ∫v du" },
  { subject: "mathematics", chapter: "integration", topic: "Standard integrals", title: "∫dx/(a² + x²)", expression: "(1/a) tan⁻¹(x/a) + C" },
  { subject: "mathematics", chapter: "differential-equations", topic: "Linear DE", title: "Integrating factor", expression: "IF = e^{∫P dx} for dy/dx + Py = Q" },
  { subject: "mathematics", chapter: "vector-algebra", topic: "Products", title: "Angle between vectors", expression: "cos θ = (a·b)/(|a||b|)" },
  { subject: "mathematics", chapter: "three-dimensional-geometry", topic: "Planes", title: "Distance from a plane", expression: "d = |ax₁+by₁+cz₁+d| / √(a²+b²+c²)" },
  { subject: "mathematics", chapter: "probability", topic: "Bayes", title: "Bayes' theorem", expression: "P(A|B) = P(B|A)P(A) / P(B)" },
];

export const DEFAULT_HABITS = [
  { key: "studied", name: "Studied today", icon: "book-open", color: "indigo", targetPerWeek: 6 },
  { key: "questions", name: "Solved questions", icon: "target", color: "sky", targetPerWeek: 6 },
  { key: "revision", name: "Completed revision", icon: "repeat", color: "emerald", targetPerWeek: 5 },
  { key: "mock", name: "Attempted a test", icon: "clipboard-check", color: "amber", targetPerWeek: 1 },
  { key: "notes", name: "Reviewed notes", icon: "notebook-pen", color: "violet", targetPerWeek: 4 },
];
