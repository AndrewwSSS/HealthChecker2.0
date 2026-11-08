import { Stack, Chip } from '@mui/material';
import LocalFireDepartmentIcon from '@mui/icons-material/LocalFireDepartment';

export default function MacroBadges({ calories, proteins, fats, carbohydrates, size = 'small' }) {
  return (
    <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
      {calories != null && (
        <Chip
          size={size}
          icon={<LocalFireDepartmentIcon />}
          label={`${calories} kcal`}
          color="warning"
          variant="outlined"
        />
      )}
      {proteins != null && (
        <Chip size={size} label={`P: ${proteins}g`} color="error" variant="outlined" />
      )}
      {fats != null && (
        <Chip size={size} label={`F: ${fats}g`} color="secondary" variant="outlined" />
      )}
      {carbohydrates != null && (
        <Chip size={size} label={`C: ${carbohydrates}g`} color="success" variant="outlined" />
      )}
    </Stack>
  );
}
