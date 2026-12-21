export interface PhotoContactEntry {
  id: string;
  name: string;
  phone: string;
  source: 'Photo 1' | 'Photo 2' | 'Photo 3';
  needsReview?: boolean;
  reviewNote?: string;
}

/**
 * Raw transcription of all 3 handwritten notebook pages uploaded by Slide & Glide.
 * Duplicates (by 10-digit Indian mobile number) are kept here ONLY so the review UI
 * can show exactly which duplicate rows were filtered out before Sheet insertion.
 */
export const UPLOADED_PHOTO_CONTACTS_RAW: PhotoContactEntry[] = [
  // ---- Photo 1 (Top) ----
  { id: 'p1-top-1', name: 'Nidhi', phone: '8861077191', source: 'Photo 1' },
  { id: 'p1-top-2', name: 'Likitha', phone: '9008094880', source: 'Photo 1' },
  { id: 'p1-top-3', name: 'Deepak', phone: '8861057772', source: 'Photo 1' },
  { id: 'p1-top-4', name: 'Likitha', phone: '7411162529', source: 'Photo 1' },

  // ---- Photo 1 (Parents - Left Column) ----
  { id: 'p1-l-1', name: 'Gangadhar', phone: '9964398255', source: 'Photo 1' },
  { id: 'p1-l-2', name: 'Venkatesh', phone: '9901955585', source: 'Photo 1' },
  { id: 'p1-l-3', name: 'Basanagouda', phone: '9611060949', source: 'Photo 1' },
  { id: 'p1-l-4', name: 'Shilpa', phone: '9611056265', source: 'Photo 1' },
  { id: 'p1-l-5', name: 'Shivalinge', phone: '9663393983', source: 'Photo 1' },
  { id: 'p1-l-6', name: 'Naveen', phone: '9886883263', source: 'Photo 1' },
  { id: 'p1-l-7', name: 'Akkamahadevi', phone: '9008454676', source: 'Photo 1' },
  { id: 'p1-l-8', name: 'Rahul', phone: '8197859909', source: 'Photo 1' },
  { id: 'p1-l-9', name: 'Vijay', phone: '9591860715', source: 'Photo 1' },
  { id: 'p1-l-10', name: 'Ramya', phone: '8050004861', source: 'Photo 1' },
  { id: 'p1-l-11', name: 'Indramma', phone: '9535487145', source: 'Photo 1' },
  { id: 'p1-l-12', name: 'Nagarjun', phone: '7022941564', source: 'Photo 1' },
  { id: 'p1-l-13', name: 'Nagesh', phone: '9972100132', source: 'Photo 1' },
  { id: 'p1-l-14', name: 'Ranjitha', phone: '6364030949', source: 'Photo 1' },
  { id: 'p1-l-15', name: 'Sushmitha', phone: '9535221960', source: 'Photo 1' },
  { id: 'p1-l-16', name: 'Soumya', phone: '8971662999', source: 'Photo 1' },

  // ---- Photo 1 (Parents - Right Column) ----
  { id: 'p1-r-1', name: 'Pavan', phone: '9980366373', source: 'Photo 1' },
  {
    id: 'p1-r-2',
    name: 'Mithun',
    phone: '9686475469',
    source: 'Photo 1',
    needsReview: true,
    reviewNote: 'Verify 9th digit (6 vs 8)',
  },
  { id: 'p1-r-3', name: 'Prathap', phone: '9538709298', source: 'Photo 1' },
  { id: 'p1-r-4', name: 'Vishal', phone: '9591666499', source: 'Photo 1' },
  { id: 'p1-r-5', name: 'Rajeshwari', phone: '9916571934', source: 'Photo 1' },
  { id: 'p1-r-6', name: 'Kailash', phone: '7406460731', source: 'Photo 1' },
  { id: 'p1-r-7', name: 'Gautham', phone: '9606087730', source: 'Photo 1' },
  {
    id: 'p1-r-8',
    name: 'Radhika',
    phone: '8660811295',
    source: 'Photo 1',
    needsReview: true,
    reviewNote: 'Overwritten digit near margin',
  },
  { id: 'p1-r-9', name: 'Arun', phone: '9900004209', source: 'Photo 1' },
  { id: 'p1-r-10', name: 'Santosh', phone: '9972812999', source: 'Photo 1' },
  {
    id: 'p1-r-11',
    name: 'Narasimha',
    phone: '9886141375',
    source: 'Photo 1',
    needsReview: true,
    reviewNote: 'Confirm spelling of name',
  },
  { id: 'p1-r-12', name: 'Mala', phone: '8197619056', source: 'Photo 1' },
  {
    id: 'p1-r-13',
    name: 'Prasad',
    phone: '994538391',
    source: 'Photo 1',
    needsReview: true,
    reviewNote: 'Only 9 digits clearly visible — check last digit',
  },
  { id: 'p1-r-14', name: 'Manoj', phone: '9035821382', source: 'Photo 1' },
  {
    id: 'p1-r-15',
    name: 'Manish',
    phone: '9964953377',
    source: 'Photo 1',
    needsReview: true,
    reviewNote: 'Confirm spelling of name',
  },
  { id: 'p1-r-16', name: 'Raghu', phone: '7892571305', source: 'Photo 1' },

  // ---- Photo 2 (Top Right) ----
  { id: 'p2-top-1', name: 'Manasa', phone: '9845871991', source: 'Photo 2' },
  { id: 'p2-top-2', name: 'Shravanthi', phone: '8431683912', source: 'Photo 2' },

  // ---- Photo 2 (Cust details - Left Column) ----
  { id: 'p2-l-1', name: 'Prahlad', phone: '9900599762', source: 'Photo 2' },
  { id: 'p2-l-2', name: 'Suchitra', phone: '9844179195', source: 'Photo 2' },
  { id: 'p2-l-3', name: 'Dileep', phone: '9880469113', source: 'Photo 2' },
  { id: 'p2-l-4', name: 'Narendra', phone: '9980639323', source: 'Photo 2' },
  { id: 'p2-l-5', name: 'Dhanalakshmi', phone: '6363160153', source: 'Photo 2' },
  { id: 'p2-l-6', name: 'Sneha', phone: '8095089193', source: 'Photo 2' },
  { id: 'p2-l-7', name: 'Harshitha', phone: '9972919224', source: 'Photo 2' },
  { id: 'p2-l-8', name: 'Divakar', phone: '9886858703', source: 'Photo 2' },
  { id: 'p2-l-9', name: 'Ramya', phone: '8050004861', source: 'Photo 2' },
  { id: 'p2-l-10', name: 'Sachin (Member)', phone: '9886438834', source: 'Photo 2' },
  { id: 'p2-l-11', name: 'Kantharaja', phone: '9980333514', source: 'Photo 2' },
  { id: 'p2-l-12', name: 'Apoorva', phone: '9008012592', source: 'Photo 2' },
  { id: 'p2-l-13', name: 'Shamanth (Amey)', phone: '9986204040', source: 'Photo 2' },

  // ---- Photo 2 (Cust details - Right Column) ----
  { id: 'p2-r-1', name: 'Daksha', phone: '9108696276', source: 'Photo 2' },
  { id: 'p2-r-2', name: 'Isabella', phone: '9037095247', source: 'Photo 2' },
  { id: 'p2-r-3', name: 'Dyuti', phone: '9972100132', source: 'Photo 2' },
  { id: 'p2-r-4', name: 'Disha', phone: '9986776845', source: 'Photo 2' },
  { id: 'p2-r-5', name: 'Atharva', phone: '9066403121', source: 'Photo 2' },
  { id: 'p2-r-6', name: 'Charvika', phone: '8105558868', source: 'Photo 2' },
  { id: 'p2-r-7', name: 'Vishika', phone: '9916602888', source: 'Photo 2' },
  { id: 'p2-r-8', name: 'Nischal', phone: '7406877797', source: 'Photo 2' },
  { id: 'p2-r-9', name: 'Daivik', phone: '8971444734', source: 'Photo 2' },
  { id: 'p2-r-10', name: 'Ayra', phone: '9019794434', source: 'Photo 2' },
  { id: 'p2-r-11', name: 'Tanvi', phone: '9611334614', source: 'Photo 2' },
  {
    id: 'p2-r-12',
    name: 'Shreyal',
    phone: '9972812111',
    source: 'Photo 2',
    needsReview: true,
    reviewNote: 'Confirm spelling (Shreyal vs Shreyas)',
  },
  { id: 'p2-r-13', name: 'Tridha', phone: '9341151000', source: 'Photo 2' },

  // ---- Photo 3 (Left Column) ----
  { id: 'p3-l-1', name: 'Prisha', phone: '9916571934', source: 'Photo 3' },
  { id: 'p3-l-2', name: 'Sonu', phone: '9535172775', source: 'Photo 3' },
  { id: 'p3-l-3', name: 'Manjunath', phone: '7411699059', source: 'Photo 3' },
  { id: 'p3-l-4', name: 'Anil', phone: '8762466362', source: 'Photo 3' },
  { id: 'p3-l-5', name: 'Shiny', phone: '9538590780', source: 'Photo 3' },
  { id: 'p3-l-6', name: 'Sagar', phone: '9538590780', source: 'Photo 3' },
  { id: 'p3-l-7', name: 'Dinesh', phone: '9008077053', source: 'Photo 3' },
  { id: 'p3-l-8', name: 'Priya', phone: '8088447339', source: 'Photo 3' },
  { id: 'p3-l-9', name: 'Divakar', phone: '6360015626', source: 'Photo 3' },
  { id: 'p3-l-10', name: 'Anand', phone: '9606428535', source: 'Photo 3' },
  { id: 'p3-l-11', name: 'Mallikarjun', phone: '6300928839', source: 'Photo 3' },
  { id: 'p3-l-12', name: 'Renuka', phone: '9880061046', source: 'Photo 3' },
  { id: 'p3-l-13', name: 'Prahlad', phone: '9900599762', source: 'Photo 3' },
  { id: 'p3-l-14', name: 'Sadashiv', phone: '9611637974', source: 'Photo 3' },
  { id: 'p3-l-15', name: 'Jahnavi', phone: '9108696276', source: 'Photo 3' },
  { id: 'p3-l-16', name: 'Rakshit', phone: '9611154502', source: 'Photo 3' },
  {
    id: 'p3-l-17',
    name: 'Sanjana',
    phone: '963273955',
    source: 'Photo 3',
    needsReview: true,
    reviewNote: 'Only 9 digits clearly visible — check last digit',
  },

  // ---- Photo 3 (Right Column) ----
  { id: 'p3-r-1', name: 'Sachin', phone: '9886438834', source: 'Photo 3' },
  {
    id: 'p3-r-2',
    name: 'Harshraj',
    phone: '9886553231',
    source: 'Photo 3',
    needsReview: true,
    reviewNote: 'Smudged middle digits — verify carefully',
  },
  { id: 'p3-r-3', name: 'Ashok', phone: '9620070666', source: 'Photo 3' },
  { id: 'p3-r-4', name: 'Anoj', phone: '8884764606', source: 'Photo 3' },
  {
    id: 'p3-r-5',
    name: 'Kula',
    phone: '9986089130',
    source: 'Photo 3',
    needsReview: true,
    reviewNote: 'Confirm spelling of name',
  },
  {
    id: 'p3-r-6',
    name: 'Chan',
    phone: '9632825788',
    source: 'Photo 3',
    needsReview: true,
    reviewNote: 'Confirm spelling (Chan vs Charu)',
  },
  { id: 'p3-r-7', name: 'Vasantha', phone: '8792964606', source: 'Photo 3' },
  {
    id: 'p3-r-8',
    name: 'Mahima',
    phone: '9606597552',
    source: 'Photo 3',
    needsReview: true,
    reviewNote: 'Confirm spelling of name',
  },
  { id: 'p3-r-9', name: 'Nagesh', phone: '9972100132', source: 'Photo 3' },
  { id: 'p3-r-10', name: 'Sarvesh', phone: '9538943344', source: 'Photo 3' },
  { id: 'p3-r-11', name: 'Jayanthi', phone: '9481811011', source: 'Photo 3' },
  { id: 'p3-r-12', name: 'Rekha', phone: '8904468337', source: 'Photo 3' },
  { id: 'p3-r-13', name: 'Pooja', phone: '6363990757', source: 'Photo 3' },
  { id: 'p3-r-14', name: 'Divakar', phone: '9880858703', source: 'Photo 3' },
  { id: 'p3-r-15', name: 'Tejas', phone: '9886164201', source: 'Photo 3' },
  { id: 'p3-r-16', name: 'Durga', phone: '8971971963', source: 'Photo 3' },
  { id: 'p3-r-17', name: 'Gayathri', phone: '8861122814', source: 'Photo 3' },
];
